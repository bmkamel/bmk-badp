function client() {
  const root = document.documentElement;
  const ar = root.lang === 'ar';
  const t = (english, arabic) => ar ? arabic : english;
  const $ = id => document.getElementById(id);
  const themeControl = $('dashboard-theme');
  const themes = ['system','light','dark'];
  const applyTheme = value => {
    if(value==='system') delete root.dataset.theme;
    else root.dataset.theme=value;
  };
  let savedTheme;
  try { savedTheme=localStorage.getItem('badp-dashboard-theme'); } catch {}
  themeControl.value=themes.includes(savedTheme)?savedTheme:(root.dataset.theme??'system');
  applyTheme(themeControl.value);
  themeControl.addEventListener('change',()=>{
    if(!themes.includes(themeControl.value)) return;
    applyTheme(themeControl.value);
    try { localStorage.setItem('badp-dashboard-theme',themeControl.value); } catch {}
  });
  const error = $('error');
  const labels = {
    queued: t('Queued', 'في الانتظار'), running: t('Running', 'قيد التنفيذ'),
    paused: t('Paused', 'متوقفة'), review: t('Ready for review', 'جاهزة للمراجعة'),
    blocked: t('Blocked', 'متعذرة'), plan: t('Planning', 'التخطيط'),
    patch: t('Building', 'الإنشاء'), test: t('Testing', 'الاختبار'),
    preview: t('Saving preview', 'حفظ المعاينة'),
  };
  const names = {
    daily_limit: t('Daily task limit reached. Try again tomorrow.', 'بلغت الحد اليومي للمهام. حاول مجددًا غدًا.'),
    invalid_attachment: t('Attach a TXT, MD, CSV or JSON file up to 4 KB.', 'أرفق ملف TXT أو MD أو CSV أو JSON بحجم لا يتجاوز 4 كيلوبايت.'),
    invalid_state: t('The task has changed. Check its latest status.', 'تغيّرت حالة المهمة. اطّلع على حالتها الحالية.'),
    unsupported_edit: t('Name the new title in quotes, for example: Change the title to "Cairo Bakery".', 'اكتب العنوان الجديد بين علامتي تنصيص، مثلًا: غيّر العنوان إلى «مخبز القاهرة».'),
    invalid_base: t('Only a version that is ready for review can be edited.', 'يمكن تعديل النسخة الجاهزة للمراجعة فقط.'),
    engineering_attachment: t('Remove the attachment to inspect the repository. Attachments are supported in chat requests.', 'أزل المرفق لإجراء فحص المستودع. تدعم طلبات المحادثة إرفاق الملفات.'),
  };
  async function api(path, options) {
    const response = await fetch('/api/chat'+path, options);
    if (response.status === 401) {
      location.assign('/');
      throw Error('unauthorized');
    }
    const body = await response.json();
    if (!response.ok) throw Error(body.error);
    return body;
  }
  function show(err) {
    error.textContent = names[err.message] ?? t('The request could not be completed. Try again.', 'تعذّر إكمال الطلب. حاول مجددًا.');
  }
  function node(tag, label) {
    const value = document.createElement(tag);
    if (label) value.textContent = label;
    return value;
  }
  const previewPanel = $('workspace-preview');
  const previewFrame = $('workspace-preview-frame');
  let activePreviewId = null;
  const previewPrompt = $('workspace-preview-prompt');
  const previewStatus = $('workspace-preview-status');
  const previewChecks = $('workspace-preview-checks');
  const previewChecksSummary = $('workspace-preview-checks-summary');
  const previewCheckList = $('workspace-preview-check-list');
  let evidenceRequest = null;
  const checkLabels = {
    entrypoint: t('HTML entry page', 'صفحة HTML الرئيسية'),
    document_title: t('Page title', 'عنوان الصفحة'),
    main_landmark: t('Main content landmark', 'معلم المحتوى الرئيسي'),
    offline_static_only: t('Static result with no external resources', 'نتيجة ثابتة من غير موارد خارجية'),
  };
  function clearPreviewEvidence(status = '') {
    evidenceRequest?.abort();
    evidenceRequest = null;
    previewStatus.textContent = status;
    previewChecks.hidden = true;
    previewChecks.open = false;
    previewChecksSummary.textContent = '';
    previewCheckList.replaceChildren();
  }
  async function loadPreviewEvidence(id) {
    clearPreviewEvidence(t('Loading review evidence…', 'بنجلب نتيجة الفحوص…'));
    const request = evidenceRequest = new AbortController();
    const current = () => activePreviewId === id && evidenceRequest === request;
    try {
      const result = await api('/' + id, {signal: request.signal});
      if (!current()) return;
      if (result.state !== 'review') { closePreview(false); return; }
      previewStatus.textContent = labels.review;
      const checks = Array.isArray(result.checks) ? result.checks.filter(check =>
        check && typeof check.name === 'string' && typeof check.passed === 'boolean') : [];
      if (!checks.length) {
        previewStatus.textContent += ' · ' + t('No check evidence recorded', 'مفيش دليل فحوص مسجّل');
        return;
      }
      const passed = checks.filter(check => check.passed).length;
      const formatter = new Intl.NumberFormat(ar ? 'ar' : 'en');
      previewChecksSummary.textContent = t(
        'Static checks passed: ' + formatter.format(passed) + ' of ' + formatter.format(checks.length),
        'نجح من الفحوص الثابتة ' + formatter.format(passed) + ' من ' + formatter.format(checks.length)
      );
      for (const check of checks) {
        const item = node('li', (Object.hasOwn(checkLabels, check.name) ? checkLabels[check.name] : check.name) +
          ' · ' + (check.passed ? t('Passed','نجح') : t('Failed','لم ينجح')));
        item.dir = 'auto';
        previewCheckList.append(item);
      }
      previewChecks.hidden = false;
    } catch (err) {
      if (current() && err.name !== 'AbortError') previewStatus.textContent =
        t('Could not load review evidence. Reload the preview to retry.', 'تعذّر تحميل نتيجة الفحوص. أعد تحميل المعاينة للمحاولة تاني.');
    }
  }
  const previewSizes = Array.from($('workspace-preview-sizes').querySelectorAll('button[data-size]'));
  const previewWidth = $('workspace-preview-width');
  function updatePreviewWidth() {
    const width = previewFrame.clientWidth;
    previewWidth.textContent = width ? t('Viewport: ', 'عرض المعاينة: ') + width + ' px' : '';
  }
  const selectPreviewSize = size => {
    if (!previewSizes.some(button => button.dataset.size === size)) return;
    previewPanel.dataset.size = size;
    for (const button of previewSizes) button.setAttribute('aria-pressed', String(button.dataset.size === size));
    updatePreviewWidth();
  };
  previewSizes.forEach(button => button.addEventListener('click', () => selectPreviewSize(button.dataset.size)));
  if (typeof ResizeObserver === 'function') new ResizeObserver(updatePreviewWidth).observe(previewFrame);
  else window.addEventListener('resize', updatePreviewWidth);
  $('workspace-preview-refresh').onclick = () => {
    if (!activePreviewId) return;
    previewFrame.src = '/api/chat/' + activePreviewId + '/preview/inline';
    void loadPreviewEvidence(activePreviewId);
  };
  function previewTrigger(id) {
    return id && $('history').querySelector('[data-preview-task="' + id + '"]');
  }
  function closePreview(restoreFocus = true) {
    const trigger = previewTrigger(activePreviewId);
    activePreviewId = null;
    clearPreviewEvidence();
    previewPrompt.textContent = '';
    previewPanel.hidden = true;
    previewFrame.removeAttribute('src');
    trigger?.setAttribute('aria-expanded', 'false');
    if (restoreFocus) trigger?.focus();
  }
  $('workspace-preview-close').onclick = () => closePreview();
  function togglePreview(task, trigger) {
    const {id} = task;
    if (id === activePreviewId) {
      closePreview();
      return;
    }
    previewTrigger(activePreviewId)?.setAttribute('aria-expanded', 'false');
    activePreviewId = id;
    const prompt = Array.from(task.prompt);
    previewPrompt.textContent = prompt.length > 160 ? prompt.slice(0, 160).join('') + '…' : task.prompt;
    trigger.setAttribute('aria-expanded', 'true');
    previewFrame.src = '/api/chat/' + id + '/preview/inline';
    previewPanel.hidden = false;
    updatePreviewWidth();
    $('workspace-preview-heading').focus();
    void loadPreviewEvidence(id);
  }
  async function refresh() {
    const {tasks} = await api('');
    if (activePreviewId && !tasks.some(task => task.id === activePreviewId && task.state === 'review')) closePreview(false);
    const fingerprint = JSON.stringify(tasks.map(task => [task, task.state === 'running' && Date.now()/1000-task.updated_at > 120]));
    if (fingerprint === refresh.last) return;
    refresh.last = fingerprint;
    $('history').replaceChildren(...tasks.reverse().map(task => {
      const article = node('article');
      const prompt = node('p', task.prompt);
      prompt.dir = 'auto';
      prompt.className = 'message';
      article.append(prompt);
      if (task.attachment_name) article.append(node('small', task.attachment_name));
      if (task.versionOf) {
        const base = tasks.find(other => other.id === task.versionOf);
        const lineage = node('small', t('New version of: ', 'نسخة جديدة من: ') + (base ? base.prompt : t('an earlier task', 'مهمة سابقة')));
        lineage.dir = 'auto';
        lineage.className = 'version-of';
        article.append(lineage);
      }
      const category = {design:t('Design','تصميم'),report:t('Report','تقرير'),
        code:t('Programming draft','مسودة برمجية'),general:t('General request','طلب عام')}[task.kind];
      const status = [task.versionOf ? t('Edited version', 'نسخة معدّلة') : category, labels[task.state] ?? task.state].filter(Boolean).join(' · ');
      const phase = task.state === 'running' && labels[task.stage] ? ' · '+labels[task.stage] : '';
      article.append(node('p', status+phase));
      const actions = node('div');
      if (task.state === 'review' && typeof task.id === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(task.id)) {
        const preview = node('button', t('Preview here', 'معاينة هنا'));
        preview.type = 'button';
        preview.dataset.previewTask = task.id;
        preview.setAttribute('aria-controls', 'workspace-preview');
        preview.setAttribute('aria-expanded', String(task.id === activePreviewId));
        preview.onclick = () => togglePreview(task, preview);
        actions.append(preview);
        const link = node('a', t('Open result', 'فتح النتيجة'));
        link.href = '/api/chat/'+task.id+'/preview';
        link.target = '_blank';
        link.rel = 'noopener';
        actions.append(link);
        const checks = node('button', t('View checks', 'عرض الفحوص'));
        checks.onclick = async () => {
          try {
            const result = await api('/'+task.id);
            if (!article.querySelector('ul')) {
              const list = node('ul');
              for (const check of result.checks) list.append(node('li', (check.passed ? '✓ ' : '✗ ')+check.name));
              article.append(list);
            }
          } catch (err) { show(err); }
        };
        actions.append(checks);
      }
      const available = task.state === 'paused' ? ['resume']
        : task.state === 'queued' ? ['pause', 'resume'] : task.state === 'running'
          ? (Date.now()/1000-task.updated_at > 120 ? ['pause', 'resume'] : ['pause']) : [];
      for (const action of available) {
        const button = node('button', action === 'pause' ? t('Stop', 'إيقاف') : t('Resume', 'استئناف'));
        button.onclick = async () => {
          error.textContent = '';
          button.disabled = true;
          try { await api('/'+task.id+'/'+action, {method: 'POST'}); await refresh(); }
          catch (err) { show(err); }
          finally { button.disabled = false; }
        };
        actions.append(button);
      }
      article.append(actions);
      return article;
    }));
    $('empty').hidden = tasks.length > 0;
  }
  async function engineering(payload) {
    const response = await fetch('/api/engineering', payload ? {
      method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload),
    } : {});
    if (!response.ok) throw Error('engineering_unavailable');
    return response.json();
  }
  async function refreshEngineering() {
    const {tasks,intake=[],usage=[],paused,inspection,discovery,generatedAt,workspace=[],dailyProviderUsage}=await engineering();
    const status=$('engineering-inspection');
    status.textContent=(inspection ? t('Latest inspection: ','آخر فحص: ')+new Date(inspection.day*86400000).toISOString().slice(0,10) : '')+(generatedAt?' · '+t('Last updated: ','آخر تحديث: ')+new Date(generatedAt).toLocaleString():'');
    if(dailyProviderUsage) status.append(node('br'),node('strong',t('Observed AI reservations (UTC day)','الحجوزات المرصودة للذكاء الاصطناعي (يوم UTC)')+' · '+new Date(dailyProviderUsage.day*86400000).toISOString().slice(0,10)),node('small',t('Requests','الطلبات')+' '+dailyProviderUsage.requests+' · '+t('Units','الوحدات')+' '+dailyProviderUsage.units+' · '+t('Cost unknown','التكلفة غير معروفة')),node('small',t('Observed BADP reservations, not provider quota remaining.','الحجوزات المرصودة لدى BADP، وليست الحصة المتبقية لدى المزود.')));
    $('engineering-switch').textContent=paused?t('Resume engineering','استئناف التشغيل الهندسي'):t('Pause engineering','إيقاف التشغيل الهندسي');
    $('engineering-switch').onclick=async()=>{try{
      await engineering({action:paused?'resume-system':'pause-system'});await refreshEngineering();
    }catch(error){show(error);}};
    $('engineering-switch').hidden=false;
    if(inspection){
      const link=node('a',t('View logs','عرض السجل'));
      link.href='https://github.com/bmkamel/bmk-badp/actions/runs/'+inspection.run_id;
      status.append(' ',link);
    }
    const discoveryPanel=$('engineering-discovery');
    discoveryPanel.replaceChildren();
    if(discovery?.report){
      discoveryPanel.append(node('h3',t('Latest repository findings','أحدث نتائج فحص المستودع')));
      const runLink=node('a',t('Open discovery run','فتح تشغيل الاكتشاف'));
      runLink.href='https://github.com/bmkamel/bmk-badp/actions/runs/'+encodeURIComponent(discovery.run_id);
      runLink.target='_blank';runLink.rel='noopener noreferrer';
      discoveryPanel.append(node('p',new Date(discovery.day*86400000).toISOString().slice(0,10)+' · '+discovery.report.findings.length+' '+t('findings','نتائج')),runLink);
      const orders=Array.isArray(discovery.report.workOrders)?discovery.report.workOrders:[];
      if(orders.length){
        const list=node('ul');
        for(const item of orders){
          const line=node('li');
          line.append(node('span',(item.path||'')+' · '+(item.kind||'')+' · '+(item.risk||'unclassified')+' · '+(item.status||'review-required')));
          const source=(discovery.report.sources||[]).find(entry=>entry.url===item.research);
          const evidence=item.sourceStatus==='retrieved'?t('Official source retrieved','تم جلب المصدر الرسمي')
            :item.sourceStatus==='unavailable'?t('Official source unavailable','المصدر الرسمي غير متاح')
            :t('Source not verified','لم يتم التحقق من المصدر');
          line.append(' ',node('small',evidence));
          if(source?.status==='retrieved'&&typeof source.excerpt==='string'&&source.excerpt.trim()){
            const details=node('details');
            details.append(node('summary',t('Evidence excerpt','مقتطف الدليل')));
            details.append(node('p',source.excerpt.slice(0,4000)));
            line.append(details);
          }
          if(item.research){
            try{const url=new URL(item.research);if(url.protocol==='https:'){const link=node('a',t('Research','المصدر'));link.href=url.href;link.target='_blank';link.rel='noopener noreferrer';line.append(' ',link);}}catch{}
          }
          list.append(line);
        }
        discoveryPanel.append(list);
      }else discoveryPanel.append(node('p',t('No research work orders were identified.','لم تُكتشف مهام بحث هندسي.')));
      discoveryPanel.append(node('small',t('Findings are review-only and cannot authorize execution.','النتائج للمراجعة فقط ولا تمنح صلاحية التنفيذ.')));
      const opportunities=Array.isArray(discovery.report.dashboardOpportunities)?discovery.report.dashboardOpportunities:[];
      if(opportunities.length){
        discoveryPanel.append(node('h3',t('Dashboard requirements not yet met','متطلبات لوحة المتابعة غير المكتملة')));
        const list=node('ul');
        for(const item of opportunities){
          const line=node('li');
          line.append(node('span',(item.title||item.requirement)+' · '+(item.status||'review-required')));
          line.append(' ',node('small',item.verifierAvailable
            ?t('Trusted verifier available','يوجد تحقق موثوق')
            :t('Execution blocked: trusted task-specific test is not registered','التنفيذ متوقف: لم يُسجل اختبار موثوق خاص بالمهمة')));
          list.append(line);
        }
        discoveryPanel.append(list);
      }
    }
    renderEngineering({tasks,intake,usage,workspace});
  }

  let engineeringRecords;
  function renderEngineering(data) {
    engineeringRecords=data;
    const {tasks,intake,usage,workspace=[]}=data;
    const views=new Map(workspace.map(view=>[view.source+':'+view.id,view]));
    const viewOf=task=>views.get((typeof task.command==='string'?'intake:':'task:')+task.id);
    const isActive=task=>viewOf(task)?.active??['queued','running','paused','blocked','needs_scope'].includes(task.status);
    const filter=$('engineering-filter').value;
    const query=$('engineering-search').value.trim().toLowerCase();
    const records=[...intake,...tasks].sort((a,b)=>Number(isActive(b))-Number(isActive(a)));
    const fingerprint=JSON.stringify([records,usage,workspace,filter,query]);
    if (fingerprint===refreshEngineering.last) return;
    refreshEngineering.last=fingerprint;
    const cards=$('engineering-summary');
    for(const card of cards.querySelectorAll('button')){
      const state=card.dataset.state;
      card.querySelector('strong').textContent=state==='all'?records.length:state==='active'?records.filter(isActive).length:records.filter(task=>task.status===state).length;
      card.setAttribute('aria-pressed',String(state===filter));
    }
    const visible=records.filter(task=>(filter==='all'||(filter==='active'?isActive(task):task.status===filter)) &&
      [task.id,task.command,task.kind,task.recipe,task.pr,task.run_id,task.merge_sha]
        .some(value=>String(value??'').toLowerCase().includes(query)));
    $('engineering-result-count').textContent=t('Showing','المعروض')+' '+visible.length+' / '+records.length;
    $('engineering-empty').hidden=visible.length!==0;
    $('engineering-history').replaceChildren(...visible.map(task=>{
      const line=node('li');
      const status={queued:t('Queued','في الانتظار'),running:t('Running','قيد التنفيذ'),
        paused:t('Paused','متوقفة'),blocked:t('Blocked','متعذرة'),verified:t('Deployment verified','تم التحقق من النشر')};
      const title=task.command||({'theme-actions':t('Arabic theme controls','تعريب زر المظهر'),'language-names':t('Language names','أسماء اللغات'),'dashboard-data-freshness':t('Dashboard data freshness','حداثة بيانات اللوحة'),'dashboard-retry-visibility':t('Task retry visibility','إظهار محاولات المهام')}[task.kind])||(task.recipe==='dashboard-theme-selector'?t('Dashboard theme selector','اختيار مظهر اللوحة'):task.kind==='dashboard-theme'?t('Dashboard theme','مظهر اللوحة'):t('Composer keyboard shortcut','اختصار لوحة المفاتيح'));
      const stage=status[task.status]||({inspected:t('Inspected','تم الفحص'),needs_scope:t('Requires engineering review','تحتاج مراجعة النطاق')}[task.status]);
      line.append(node('span',title+' · '+stage+' '));
      const view=viewOf(task);
      if(view){
        line.classList.add('task-card');
        if(view.active) line.dataset.active='true';
        const unverified=t('Unverified','غير متحقق');
        const facts=node('dl');
        facts.className='task-facts';
        const fact=(label,value,state)=>{
          const item=node('div');
          if(state) item.dataset.state=state;
          item.append(node('dt',label));
          const detail=node('dd');
          if(typeof value==='string') detail.textContent=value; else detail.append(value);
          item.append(detail);
          facts.append(item);
        };
        const lang=ar?'ar':'en';
        fact(t('Owner','المسؤول'),view.owner[lang]);
        fact(t('Stage','المرحلة'),(view.stage.step?t('Step ','الخطوة ')+view.stage.step+t(' of ',' من ')+view.stage.of+' · ':'')+view.stage[lang],view.stage.key);
        const testState={passed:t('Passed','نجحت'),failed:t('Failed','فشلت'),unverified}[view.tests.state];
        const tests=node('span',testState);
        if(view.tests.items.length) tests.append(node('small',view.tests.items.map(item=>item.name+': '+item.result).join(' · ')));
        if(view.tests.url){const link=node('a',t('Open run','فتح التشغيل'));link.href=view.tests.url;link.target='_blank';link.rel='noopener noreferrer';tests.append(' ',link);}
        fact(t('Tests','الاختبارات'),tests,view.tests.state);
        fact(t('Review','المراجعة'),{passed:t('Passed','نجحت'),failed:t('Failed','فشلت')}[view.review]??unverified,view.review);
        if(view.preview){
          const link=node('a',t('Open live preview','فتح المعاينة الحية'));
          link.href=view.preview;link.target='_blank';link.rel='noopener noreferrer';
          if(view.deployment.sha) link.append(' ',node('small',view.deployment.sha.slice(0,7)));
          fact(t('Preview','المعاينة'),link,'verified');
        } else if(view.deployment.state==='verified') fact(t('Preview','المعاينة'),t('Replaced by a later release','استُبدلت بإصدار أحدث')+' · '+view.deployment.sha.slice(0,7));
        else fact(t('Preview','المعاينة'),view.active?t('Not available yet','غير متاحة بعد'):unverified,'unverified');
        if(view.next?.[lang]) fact(t('Next','التالي'),view.next[lang]);
        line.append(facts);
      }
       if(Number.isInteger(task.attempts)) line.append(node('small',t('Attempts','المحاولات')+' '+task.attempts));
      if(task.reason) line.append(node('small',task.reason==='daily_quota'?t('Daily quota reserved. Retries next UTC day.','الحصة اليومية محجوزة. تُستأنف المحاولة في اليوم التالي بتوقيت UTC.'):task.reason));
      if(task.summary) line.append(node('small',JSON.parse(task.summary).join(', ')||t('No eligible change','لا يوجد تغيير مؤهل')));
      if(task.research){
        const record=JSON.parse(task.research);
        const sources=['https://raw.githubusercontent.com/mdn/content/','https://raw.githubusercontent.com/unicode-org/cldr-json/'];
        if(sources.some(prefix=>record.url?.startsWith(prefix))){
          const link=node('a',t('Research','مصدر البحث'));
          link.href=record.url;
          link.target='_blank';
          link.rel='noopener noreferrer';
          line.append(' ',link,' ');
        }
      }
      if(task.provider) line.append(node('small',task.provider));
      const attempt=usage.find(entry=>entry.task_id===task.id);
      if(attempt && (attempt.prompt_tokens!=null || attempt.completion_tokens!=null)){
        line.append(node('small',' · '+t('Tokens in / out','رموز الإدخال / الإخراج')+' '+(attempt.prompt_tokens??'—')+' / '+(attempt.completion_tokens??'—')));
        if(attempt.reported_cost===0) line.append(node('small',' · $0'));
      }
      if(task.pr){
        const link=node('a',t('Pull request','طلب الدمج'));
        link.href='https://github.com/bmkamel/bmk-badp/pull/'+task.pr;
        line.append(link);
      }
      line.append(' ',node('small',t('Task ID','معرّف المهمة')+' '+task.id));
      if(typeof task.merge_sha==='string' && /^[a-f0-9]{40}$/i.test(task.merge_sha)){
        const link=node('a',t('Merged commit','الالتزام المدمج')+' '+task.merge_sha.slice(0,7));
        link.href='https://github.com/bmkamel/bmk-badp/commit/'+task.merge_sha;
        line.append(' ',link);
      } else {
        line.append(' ',node('small',t('Merge evidence unavailable','دليل الدمج غير متاح')));
      }
      if(task.run_id){
        const link=node('a',t(' Run evidence',' سجل التشغيل'));
        link.href='https://github.com/bmkamel/bmk-badp/actions/runs/'+task.run_id;
        line.append(link);
      }
      if(task.status==='queued'||task.status==='paused'){
        const pause=task.status==='queued';
        const button=node('button',pause?t('Pause','إيقاف'):t('Resume','استئناف'));
        button.onclick=async()=>{try{await engineering({id:task.id,action:pause?'pause':'resume'});await refreshEngineering();}catch(error){show(error);}};
        line.append(button);
      }
      return line;
    }));
  }
  $('prompt').addEventListener('keydown', event => {
    if (event.key !== 'Enter' || (!event.ctrlKey && !event.metaKey) || event.isComposing || $('send').disabled) return;
    event.preventDefault();
    $('composer').requestSubmit();
  });
  $('composer').onsubmit = async event => {
    event.preventDefault();
    error.textContent = '';
    $('send').disabled = true;
    try {
      const command=$('prompt').value.trim();
      const mode=$('engineering-mode').value;
      const development=/افحص|ابحث|طور|طوّر|حسّن|حسن|برمج|أصلح|اصلح|نفذ|inspect|research|improve|implement|fix|develop|build/iu;
      if (mode==='engineering' || (mode==='auto' && /BADP/iu.test(command) && development.test(command))) {
        if($('file').files.length) throw Error('engineering_attachment');
        await engineering({action:'inspect',id:crypto.randomUUID(),command});
        $('composer').reset();
        await refreshEngineering();
        return;
      }
      const file = $('file').files[0];
      if (file?.size > 4000) throw Error('invalid_attachment');
      const attachment = file ? {name: file.name, text: await file.text()} : undefined;
      const payload = {id: crypto.randomUUID(), prompt: $('prompt').value, attachment, allowAi: $('allow-ai').checked};
      await api('', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(payload)});
      $('composer').reset();
      await refresh();
    } catch (err) { show(err); }
    finally { $('send').disabled = false; }
  };
  $('workspace-edit-form').onsubmit = async event => {
    event.preventDefault();
    const input = $('workspace-edit-input');
    const status = $('workspace-edit-status');
    status.textContent = '';
    if (!activePreviewId || !input.value.trim()) return;
    $('workspace-edit-send').disabled = true;
    try {
      const payload = {id: crypto.randomUUID(), prompt: input.value, editOf: activePreviewId};
      await api('', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(payload)});
      input.value = '';
      status.textContent = t('New version created. The original is unchanged.', 'اتعملت نسخة جديدة. النسخة الأصلية زي ما هي.');
      await refresh();
    } catch (err) {
      status.textContent = names[err.message] ?? t('The edit could not be saved. Try again.', 'تعذّر حفظ التعديل. حاول مجددًا.');
    } finally { $('workspace-edit-send').disabled = false; }
  };
  refresh().catch(show);
  const loadEngineering=()=>{
    refreshEngineering().then(()=>{
      $('engineering-error').hidden=true;
    }).catch(()=>{
      $('engineering-error').hidden=false;
    });
  };
  const renderLatest=()=>{if(engineeringRecords) renderEngineering(engineeringRecords);};
  $('engineering-filter').addEventListener('change',renderLatest);
  $('engineering-search').addEventListener('input',renderLatest);
  $('engineering-summary').addEventListener('click',event=>{
    const card=event.target.closest('button[data-state]');
    if(!card) return;
    $('engineering-filter').value=card.dataset.state;
    renderLatest();
  });
  loadEngineering();
  setInterval(() => { if (!document.hidden) { refresh().catch(() => {}); loadEngineering(); } }, 30000);
}

export function chatPage(lang, theme) {
  const ar = lang === 'ar';
  const t = (english, arabic) => ar ? arabic : english;
  return `<!doctype html><html lang="${lang}" dir="${ar ? 'rtl' : 'ltr'}"${theme === 'light' ? ' data-theme="light"' : ''}><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>BADP · ${t('Development chat','محادثة التطوير')}</title>
<style>
:root{color-scheme:dark;--bg:#101726;--surface:#151f30;--raised:#1c283c;--line:#384a62;--ink:#f1f5fb;--muted:#afbdd0;--accent:#a9def6;--on-accent:#102026;--failure:#ffb5aa;--radius:16px;--gutter:24px}
@media(prefers-color-scheme:light){:root{color-scheme:light;--bg:#f2f5f9;--surface:#fff;--raised:#f4f7fb;--line:#c9d4e0;--ink:#192638;--muted:#475a71;--accent:#17547b;--on-accent:#fff;--failure:#9a2521}}
[data-theme=light]{color-scheme:light;--bg:#f2f5f9;--surface:#fff;--raised:#f4f7fb;--line:#c9d4e0;--ink:#192638;--muted:#475a71;--accent:#17547b;--on-accent:#fff;--failure:#9a2521}
[data-theme=dark]{color-scheme:dark;--bg:#101726;--surface:#151f30;--raised:#1c283c;--line:#384a62;--ink:#f1f5fb;--muted:#afbdd0;--accent:#a9def6;--on-accent:#102026;--failure:#ffb5aa}
*{box-sizing:border-box}
[hidden]{display:none!important}
body{margin:0;background:var(--bg);color:var(--ink);font:1rem/1.6 system-ui,sans-serif}
a{color:var(--accent);text-underline-offset:.25em}
:is(a,button,textarea,input,select):focus-visible{outline:2px solid var(--accent);outline-offset:3px}
button,select,input,textarea{font:inherit;color:inherit}
button,select,input[type=search],textarea{background:var(--raised);border:1px solid var(--line);border-radius:10px;padding:.55rem .7rem;max-width:100%;min-width:0}
button,select{min-height:44px}
button{cursor:pointer}button:disabled{opacity:.65;cursor:wait}
p,h1,h2,h3,ul{margin-block-start:0}
p{margin-block-end:1rem}h1,h2,h3{line-height:1.25}
h1{font-size:clamp(1.9rem,4vw,3rem);letter-spacing:-.04em;margin-block-end:.5rem}
html[dir=rtl] h1{letter-spacing:normal}
h2{font-size:1.17rem;margin-block-end:.5rem}
small,.muted,.subtitle{color:var(--muted)}
.topbar{display:flex;flex-wrap:wrap;gap:12px 20px;align-items:center;justify-content:space-between;background:var(--surface);border-block-end:1px solid var(--line);padding:12px max(16px,calc((100% - 1400px)/2))}
.brand{display:flex;align-items:center;gap:10px;color:var(--ink);text-decoration:none;white-space:nowrap}
.topbar .brand { min-height: 44px; }
.brand-mark{display:grid;place-items:center;width:34px;aspect-ratio:1;border-radius:11px;background:var(--accent);color:var(--on-accent);font-weight:800}
.shortcut{color:var(--muted);display:inline-flex;align-items:center;min-height:44px;font-size:.875rem}
.settings,.tools,article div{display:flex;gap:8px 12px;flex-wrap:wrap;align-items:center}
.settings{font-size:.875rem}.settings form{margin:0}.settings a{line-height:44px}.theme-control{display:inline-flex;align-items:center;gap:6px;white-space:nowrap}.theme-control select{max-width:125px}
.workspace{max-width:1440px;margin:auto;padding:clamp(14px,3vw,38px);display:grid;align-items:start;gap:var(--gutter);grid-template-columns:minmax(0,1fr)}
@media(min-width:980px){.workspace{grid-template-areas:"tasks command";grid-template-columns:minmax(310px,.69fr) minmax(0,1fr)}.command-pane{grid-area:command}.engineering-pane{grid-area:tasks}}
.command-pane,.engineering-pane{min-width:0;overflow-wrap:anywhere}
.overline{font-size:.8rem;color:var(--accent);font-weight:700;margin-block-end:.65rem}
.subtitle{max-width:58ch}
#dashboard-theme { min-height: 44px; }
.panel{border:1px solid var(--line);border-radius:var(--radius);background:var(--surface);padding:clamp(14px,2.25vw,24px)}
label{font-size:.875rem}#composer{display:grid;gap:10px}
.composer-header{display:flex;gap:8px 12px;align-items:center;justify-content:space-between;flex-wrap:wrap}
.request-type{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
#engineering-mode { min-height: 44px; }
textarea{width:100%;min-height:110px;resize:vertical;padding:12px}
#prompt::placeholder{color:var(--muted);opacity:1}
.tools{font-size:.875rem;justify-content:space-between}
.tools input[type=file]{max-width:100%;min-width:0}
#file { min-height: 44px; }
.attach-tools{min-width:0;flex:1 1 100%;display:flex;gap:6px 12px;flex-wrap:wrap;align-items:center}
.consent{display:flex;align-items:baseline;gap:6px}
#allow-ai { inline-size: 24px; block-size: 24px; accent-color: var(--accent); }
#send{background:var(--accent);color:var(--on-accent);border-color:transparent;font-weight:700;padding-inline:1.25rem}
@media (max-width: 480px) { #send { width: 100%; min-height: 48px; } }
#error{color:var(--failure);margin:0}#error:empty{display:none}
#workspace-preview{margin-block-start:var(--gutter)}
.preview-header{display:flex;justify-content:space-between;align-items:center;gap:8px 12px;flex-wrap:wrap;margin-block-end:12px}
.preview-header h2{margin:0}
#workspace-preview-frame{display:block;width:100%;height:clamp(280px,60vh,640px);border:1px solid var(--line);border-radius:12px;background:var(--bg)}
#workspace-preview-frame { height: clamp(280px, 60dvh, 640px); }
.preview-evidence{background:var(--raised);border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin-block-end:12px}
.preview-evidence p{margin-block:0 .4rem}.preview-evidence p:last-child{margin-block-end:0}
#workspace-preview-prompt{font-weight:700;overflow-wrap:anywhere;white-space:pre-line}
#workspace-preview-status{font-weight:600}
#workspace-preview-checks summary{cursor:pointer;min-height:44px;padding-block:9px;color:var(--accent)}
#workspace-preview-check-list{margin-block:0 .5rem;padding-inline-start:1.5rem}
.preview-controls{display:flex;justify-content:space-between;align-items:center;gap:8px 12px;flex-wrap:wrap;margin-block-end:8px}
.preview-sizes{display:flex;gap:6px;flex-wrap:wrap}
.preview-sizes button[aria-pressed=true]{border-color:var(--accent);box-shadow:inset 0 0 0 1px var(--accent);color:var(--accent)}
.preview-stage{display:grid;min-width:0;justify-items:center;background:var(--raised);border-radius:12px}
#workspace-preview[data-size=phone] #workspace-preview-frame{max-width:392px}
#workspace-preview[data-size=tablet] #workspace-preview-frame{max-width:642px}
#workspace-edit-form{display:grid;gap:.4rem;margin-block-start:var(--gutter)}#workspace-edit-form label{font-weight:700}
.edit-row{display:flex;flex-wrap:wrap;gap:8px}.edit-row input{flex:1 1 220px;min-width:0;min-height:44px}.edit-row button{min-height:44px}
@media (max-width: 600px) { #workspace-edit-send { width: 100%; min-height: 48px; } }
.hint{margin:0;color:var(--muted);font-size:.9rem}
.version-of{display:block;color:var(--muted);overflow-wrap:anywhere}
#workspace-preview-width{margin-block:0 .6rem;font-size:.82rem;color:var(--muted)}
.activity-heading{margin-block:var(--gutter) .6rem}
article{border:1px solid var(--line);background:var(--surface);border-radius:var(--radius);padding:14px 16px;margin-block-end:10px}
article p{margin-block-end:.65rem}.message{white-space:pre-wrap;font-weight:600}
.project-metrics{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-block:14px}
.project-metrics button{text-align:start;display:grid;gap:2px;min-height:74px;align-content:center;font-size:.78rem;overflow-wrap:anywhere}
.project-metrics button[aria-pressed=true]{border-color:var(--accent);box-shadow:inset 0 0 0 1px var(--accent)}
.project-metrics strong{font-size:1.3rem;color:var(--accent)}
.project-filters{display:grid;gap:10px}.project-filters label:first-child{display:grid;gap:4px}
#engineering-filter { min-height: 44px; }
#engineering-result-count,.engineering-footnote,#engineering-inspection{font-size:.84rem;color:var(--muted);margin-block:10px}
#engineering-error{color:var(--failure)}
#engineering-inspection a, #engineering-discovery a, #history article a { display: inline-flex; align-items: center; min-height: 44px; }
#engineering-history{list-style:none;padding:0;display:grid;gap:8px}#engineering-history li{border:1px solid var(--line);border-radius:10px;padding:10px;overflow-wrap:anywhere}#engineering-history a,#engineering-history small{margin-inline-end:8px}
@media (min-width: 800px) { #engineering-history { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; } #engineering-history li { padding: 16px; } }
.engineering-pane{container-type:inline-size}#engineering-history{margin:0}
@container (max-width:480px){#engineering-history{grid-template-columns:minmax(0,1fr);gap:8px}}
#engineering-history li{border:1px solid var(--line);background:var(--raised);border-radius:12px;padding:12px}
#engineering-history li>span:first-child{display:block;font-weight:600}
#engineering-history a,#engineering-history small{margin-inline-end:.5rem}
@media (max-width: 560px) { #engineering-history a { display: inline-flex; align-items: center; min-height: 48px; } }
#engineering-discovery{font-size:.875rem}
#engineering-discovery summary { min-height: 44px; }
.task-facts{display:grid;grid-template-columns:minmax(0,1fr);gap:6px;margin:10px 0}
.task-facts div{display:grid;grid-template-columns:minmax(84px,max-content) minmax(0,1fr);gap:2px 10px;align-items:baseline}
.task-facts dt{color:var(--muted);font-size:.8rem}.task-facts dd{margin:0;font-weight:600;overflow-wrap:anywhere}
.task-facts [data-state=unverified] dd,.task-facts [data-state=blocked] dd{color:var(--muted);font-style:italic}
.task-facts [data-state=failed] dd{color:var(--failure)}
.task-card[data-active=true]{border-inline-start:4px solid var(--accent)}
@container (min-width:640px){.task-facts{grid-template-columns:repeat(2,minmax(0,1fr))}}
.task-facts dd small{display:block;font-weight:400}
.empty-state{border:1px dashed var(--line);color:var(--muted);border-radius:var(--radius);padding:16px}
@media(min-width:980px){.portal-shell{display:grid;grid-template-columns:minmax(134px,166px) minmax(0,1fr);max-width:1560px;margin:auto}.topbar{flex-direction:column;align-items:stretch;justify-content:start;align-self:start;gap:20px;padding:20px 14px;border-inline-end:1px solid var(--line);border-block-end:0;min-height:100vh}.topbar nav{display:grid;justify-items:start}.theme-control{display:grid;gap:3px}.workspace{width:100%}}
</style><div class="portal-shell"><header class="topbar">
<a class="brand" href="#workspace"><span class="brand-mark" aria-hidden="true">B</span><strong>BMK BADP</strong></a>
<nav class="settings" aria-label="${t('Workspace navigation and settings','التنقل وإعدادات مساحة العمل')}">
<a class="shortcut" href="#engineering-heading">${t('Tasks','المهام')}</a><a class="shortcut" href="/dashboard/office?lang=${lang}">${t('Office','المكتب')}</a><a class="shortcut" href="/api/development/validation">${t('Engine checks','فحوص المحرك')}</a>
<a href="?lang=${ar ? 'en' : 'ar'}">${ar ? 'English' : 'العربية'}</a>
<form method="post" action="/auth/logout"><button>${t('Sign out','تسجيل الخروج')}</button></form><span class="theme-control"><label for="dashboard-theme">${t('Theme','المظهر')}</label><select id="dashboard-theme"><option value="system">${t('System','النظام')}</option><option value="light">${t('Light','فاتح')}</option><option value="dark">${t('Dark','داكن')}</option></select></span>
</nav></header><main class="workspace" id="workspace">
<section class="command-pane" aria-labelledby="workspace-heading"><p class="overline">${t('BADP workspace','مساحة عمل BADP')}</p>
<h1 id="workspace-heading">${t('Development workspace','مساحة التطوير')}</h1>
<p class="subtitle">${t('Describe what you want to build, then follow the work and open the result here.','اكتب اللي محتاج تطوّره، وتابع التنفيذ وافتح النتيجة من هنا.')}</p>
<form id="composer" class="panel"><div class="composer-header"><label for="prompt"><strong>${t('Development command','أمر التطوير')}</strong></label>
<div class="request-type"><label for="engineering-mode">${t('Request type','نوع الطلب')}</label>
<select id="engineering-mode"><option value="auto">${t('Automatic','تلقائي')}</option><option value="engineering">${t('BADP engineering','تطوير BADP')}</option><option value="chat">${t('Chat and previews','محادثة ومعاينات')}</option></select></div></div>
<textarea id="prompt" dir="auto" required maxlength="2000" placeholder="${t('Create a static page for the project overview','أنشئ صفحة ثابتة للتعريف بالمشروع')}"></textarea>
<div class="tools"><div class="attach-tools"><label for="file">${t('Attach text (4 KB max)','إرفاق ملف نصي (حتى 4 كيلوبايت)')}</label><input id="file" type="file" accept=".txt,.md,.json,.csv"></div>
<label class="consent"><input id="allow-ai" type="checkbox"> ${t('Send this public command to OpenRouter for an AI draft','إرسال هذا الأمر العام إلى OpenRouter لإعداد مسودة بالذكاء الاصطناعي')}</label>
<button id="send">${t('Send','إرسال')}</button></div><p id="error" role="status"></p></form>
<section id="workspace-preview" class="panel" hidden aria-labelledby="workspace-preview-heading">
<div class="preview-header"><h2 id="workspace-preview-heading" tabindex="-1">${t('Private task preview','معاينة المهمة الخاصة')}</h2>
<button id="workspace-preview-close" type="button">${t('Back to task','الرجوع للمهمة')}</button></div>
<div class="preview-evidence"><p id="workspace-preview-prompt" dir="auto"></p>
<p id="workspace-preview-status" role="status"></p>
<details id="workspace-preview-checks" hidden><summary id="workspace-preview-checks-summary"></summary><ul id="workspace-preview-check-list"></ul></details>
<p class="muted">${t('Private preview. Deployment is not verified here.','دي معاينة خاصة. النشر مش متحقق منه هنا.')}</p></div>
<div class="preview-controls"><div class="preview-sizes" id="workspace-preview-sizes" role="group" aria-label="${t('Preview size','مقاس المعاينة')}">
<button type="button" data-size="phone" aria-controls="workspace-preview-frame" aria-pressed="false">${t('Phone','موبايل')}</button>
<button type="button" data-size="tablet" aria-controls="workspace-preview-frame" aria-pressed="false">${t('Tablet','تابلت')}</button>
<button type="button" data-size="fit" aria-controls="workspace-preview-frame" aria-pressed="true">${t('Fit to space','ملء المساحة')}</button></div>
<button type="button" id="workspace-preview-refresh">${t('Reload preview','إعادة تحميل المعاينة')}</button></div>
<p id="workspace-preview-width" dir="auto"></p>
<div class="preview-stage"><iframe id="workspace-preview-frame" title="${t('Generated task preview','المعاينة الناتجة عن المهمة')}" sandbox="" referrerpolicy="no-referrer"></iframe></div>
<form id="workspace-edit-form" class="edit-form"><label for="workspace-edit-input">${t('Edit this version','تعديل هذه النسخة')}</label>
<p id="workspace-edit-hint" class="hint">${t('Change one visible element. Example: Change the title to "Cairo Bakery". A new version is saved and this one stays unchanged.','غيّر عنصرًا ظاهرًا واحدًا. مثال: غيّر العنوان إلى «مخبز القاهرة». هتتحفظ نسخة جديدة والنسخة دي هتفضل زي ما هي.')}</p>
<div class="edit-row"><input id="workspace-edit-input" name="edit" dir="auto" maxlength="200" required aria-describedby="workspace-edit-hint workspace-edit-status">
<button id="workspace-edit-send" type="submit">${t('Save as new version','حفظ كنسخة جديدة')}</button></div>
<p id="workspace-edit-status" role="status" dir="auto"></p></form></section>
<h2 class="activity-heading" id="activity-heading">${t('Conversation and results','المحادثة والنتائج')}</h2>
<section id="history" aria-labelledby="activity-heading"></section>
<p id="empty" class="empty-state">${t('New requests and their previews will appear here.','الطلبات الجديدة ونتايج المعاينة هتظهر هنا.')}</p></section>
<section class="engineering-pane panel" aria-labelledby="engineering-heading"><p class="overline">${t('Execution','التنفيذ')}</p>
<h2 id="engineering-heading">${t('Task monitor','متابعة المهام')}</h2>
<p class="muted">${t('Check what is running, what is blocked, and what actually deployed.','شوف إيه اللي شغّال، وإيه اللي وقف، وإيه اللي اتنشر فعلًا.')}</p>
<div id="engineering-summary" class="project-metrics" role="group" aria-label="${t('Filter recent records','تصفية السجلات الحديثة')}">
${[['all',t('Recent records','السجلات الحديثة')],['active',t('Active tasks','المهام النشطة')],['queued',t('Queued','في الانتظار')],['running',t('Running','قيد التنفيذ')],['verified',t('Deployment verified','تم التحقق من النشر')]].map(([state,label])=>`<button type="button" data-state="${state}" aria-pressed="${state==='all'}"><strong>—</strong><span>${label}</span></button>`).join('')}
</div>
<div class="project-filters">
<label for="engineering-search">${t('Search by command, task ID or PR','ابحث بالأمر أو معرّف المهمة أو طلب الدمج')}
<input id="engineering-search" type="search" dir="auto"></label>
<label for="engineering-filter">${t('Task status','حالة المهمة')}</label>
<select id="engineering-filter">
<option value="all">${t('All statuses','كل الحالات')}</option>
<option value="active">${t('Active tasks','المهام النشطة')}</option>
<option value="queued">${t('Queued','في الانتظار')}</option>
<option value="running">${t('Running','قيد التنفيذ')}</option>
<option value="paused">${t('Paused','متوقفة')}</option>
<option value="blocked">${t('Blocked','متعذرة')}</option>
<option value="verified">${t('Deployment verified','تم التحقق من النشر')}</option>
</select></div>
<p id="engineering-result-count" role="status"></p>
<p id="engineering-error" role="status" hidden>${t('Could not refresh project data. Any displayed records are from the last successful refresh.','تعذّر تحديث بيانات المشروع. السجلات الظاهرة، إن وجدت، من آخر تحديث ناجح.')}</p>
<p id="engineering-empty" hidden>${t('No recent records match this view.','لا توجد سجلات حديثة مطابقة لهذا العرض.')}</p><p class="engineering-footnote">${t('Use “Improve BADP dashboard” to queue the next approved interface change.','أرسل «طور واجهة BADP» لإدراج تحسين الواجهة المعتمد في قائمة التنفيذ.')}</p><button id="engineering-switch" hidden></button><p id="engineering-inspection"></p><div id="engineering-discovery"></div><ul id="engineering-history"></ul></section>
</main></div><script src="/dashboard/chat.js" defer></script></html>`;
}

export function chatStatusBanner(state, lang) {
  const ar = lang === 'ar';
  const msgs = {
    ready: { en: 'Ready', ar: 'جاهز' },
    working: { en: 'Working', ar: 'جاري العمل' },
    blocked: { en: 'Blocked', ar: 'محجوز' },
    paused: { en: 'Paused', ar: 'متوقف' }
  };
  let text;
  if (msgs[state]) {
    text = ar ? msgs[state].ar : msgs[state].en;
  } else {
    text = ar ? 'غير مؤكد' : 'Unverified';
  }
  const dir = ar ? 'rtl' : 'ltr';
  return `<section role="status" dir="${dir}">${text}</section>`;
}
export const chatScript = '('+client.toString()+')();';

export function statusSummaryBoard(states, lang) {
  const ar = lang === 'ar';
  const arr = Array.isArray(states) ? states : [];
  const count = (s) => arr.filter(x => x === s).length;
  const known = ['ready', 'working', 'blocked', 'paused'];
  const unverified = arr.length - known.reduce((sum, s) => sum + count(s), 0);
  const total = arr.length;
  const label = ar ? `\u0627\u0644\u0625\u062c\u0645\u0627\u0644\u064a: ${total}` : `Total: ${total}`;
  return Object.freeze({ total, ready: count('ready'), working: count('working'), blocked: count('blocked'), paused: count('paused'), unverified, label });
}

export function statusLoadBoard(states, lang) {
  const ar = lang === 'ar';
  const arr = Array.isArray(states) ? states : [];
  const working = arr.filter(s => s === 'working').length;
  const ready = arr.filter(s => s === 'ready').length;
  const load = working + ready;
  const label = ar ? 'الحمل' : 'Load';
  return Object.freeze({ working, ready, load, label });
}

export function statusClearBoard(states, lang) {
  const ar = lang === 'ar';
  if (!Array.isArray(states)) {
    return Object.freeze({ blocked: null, paused: null, clear: null, label: ar ? 'حالة غير صالحة' : 'Invalid state' });
  }
  const blocked = states.filter(s => s === 'blocked').length;
  const paused = states.filter(s => s === 'paused').length;
  const clear = blocked === 0 && paused === 0;
  const label = ar
    ? (clear ? 'اللوحة واضحة' : 'اللوحة غير واضحة')
    : (clear ? 'Board clear' : 'Board not clear');
  return Object.freeze({ blocked, paused, clear, label });
}

export function statusAttentionBoard(states, lang) {
  const ar = lang === 'ar';
  const label = ar ? 'انتباه' : 'Attention';
  if (!Array.isArray(states)) {
    return { attention: null, label };
  }
  const blockedCount = states.filter(s => s === 'blocked').length;
  const pausedCount = states.filter(s => s === 'paused').length;
  const attention = (blockedCount + pausedCount) > 0;
  return { attention, label };
}

export function statusReadyBoard(states, lang) {
  const ar = lang === 'ar';
  const arr = Array.isArray(states) ? states : [];
  const total = arr.length;
  const ready = arr.filter(s => s === 'ready').length;
  const percent = total === 0 ? null : Math.round((ready / total) * 100);
  const label = ar ? `\u0627\u0644\u0625\u062c\u0645\u0627\u0644\u064a: ${total} | \u0627\u0644\u062c\u0627\u0647\u0632: ${ready}` : `Total: ${total} | Ready: ${ready}`;
  return Object.freeze({ total, ready, percent, label });
}

export function statusWorkingBoard(states, lang) {
  const ar = lang === 'ar';
  if (!Array.isArray(states)) {
    return Object.freeze({ working: 0, blocked: 0, load: 0, label: ar ? 'الحمل' : 'Load' });
  }
  const working = states.filter(s => s === 'working').length;
  const blocked = states.filter(s => s === 'blocked').length;
  const load = working + blocked;
  const label = ar ? 'الحمل' : 'Load';
  return Object.freeze({ working, blocked, load, label });
}

// Status board component – lists states with bilingual labels and RTL/LTR direction
export function statusBoard(states, lang) {
  const ar = lang === 'ar';
  const labels = {
    ready:   { en: 'Ready',   ar: 'جاهز' },
    working: { en: 'Working', ar: 'جاري العمل' },
    blocked: { en: 'Blocked', ar: 'محجوز' },
    paused:  { en: 'Paused',  ar: 'متوقف' }
  };

  // Helper to render a single label, falling back to "unverified"
  const renderLabel = (key) => {
    const entry = labels[key];
    if (entry) return ar ? entry.ar : entry.en;
    return ar ? 'غير مُتحقق' : 'unverified';
  };

  let items = '';
  if (Array.isArray(states) && states.length) {
    for (const s of states) {
      items += `<li>${renderLabel(s)}</li>`;
    }
  } else {
    items = `<li>${ar ? 'غير مُتحقق' : 'unverified'}</li>`;
  }

  return `<section dir="${ar ? 'rtl' : 'ltr'}">${items}</section>`;
}

export function statusBlockedBoard(states, lang) {
  const ar = lang === 'ar';
  if (!Array.isArray(states)) {
    return Object.freeze({ total: 0, blocked: 0, percent: null, label: ar ? 'لا توجد حالات' : 'No states' });
  }
  const total = states.length;
  const blocked = states.filter(s => s === 'blocked').length;
  const percent = total === 0 ? null : Math.round((blocked / total) * 100);
  const label = ar ? 'لوحة الحالات المحجوزة' : 'Blocked status board';
  return Object.freeze({ total, blocked, percent, label });
}

export function statusWorkingShareBoard(states, lang) {
  const ar = lang === 'ar';
  if (!Array.isArray(states)) {
    return Object.freeze({ total: 0, working: 0, percent: null, label: ar ? '\u0627\u0644\u0625\u062c\u0645\u0627\u0644\u064a: 0 | \u0627\u0644\u062c\u0627\u0631\u064a: 0' : 'Total: 0 | Working: 0' });
  }
  const total = states.length;
  const working = states.filter(s => s === 'working').length;
  const percent = total === 0 ? null : Math.round((working / total) * 100);
  const label = ar ? `\u0627\u0644\u0625\u062c\u0645\u0627\u0644\u064a: ${total} | \u0627\u0644\u062c\u0627\u0631\u064a: ${working}` : `Total: ${total} | Working: ${working}`;
  return Object.freeze({ total, working, percent, label });
}

export function statusReadyShareBoard(states, lang) {
  const ar = lang === 'ar';
  const arr = Array.isArray(states) ? states : [];
  const total = arr.length;
  const ready = arr.filter(s => s === 'ready').length;
  const percent = total === 0 ? null : Math.round((ready / total) * 100);
  const label = ar
    ? `\u0627\u0644\u0625\u062c\u0645\u0627\u0644\u064a: ${total} | \u0627\u0644\u062c\u0627\u0647\u0632: ${ready}`
    : `Total: ${total} | Ready: ${ready}`;
  return Object.freeze({ total, ready, percent, label });
}

export function statusIdleBoard(states, lang) {
  const ar = lang === 'ar';
  const arr = Array.isArray(states) ? states : [];
  const total = arr.length;
  const idle = arr.filter(s => !['ready', 'working', 'blocked'].includes(s)).length;
  const label = ar ? 'خامل' : 'Idle';
  return Object.freeze({ total, idle, label });
}

export function sessionBanner(state, lang) {
  const rtl = lang === 'ar';
  const dir = rtl ? 'rtl' : 'ltr';
  const t = (en, ar) => rtl ? ar : en;
  const label = {
    connected: t('Connected', 'متصل'),
    connecting: t('Connecting', 'جار الاتصال'),
    offline: t('Offline', 'غير متصل')
  }[state] || t('unverified', 'غير موثوق');
  return `<section dir="${dir}">${label}</section>`;
}

export function statusReadyPercentBoard(states, lang) {
  const ar = lang === 'ar';
  if (!Array.isArray(states)) {
    return Object.freeze({ total: 0, ready: 0, percent: null, label: ar ? '\u0627\u0644\u0625\u062c\u0645\u0627\u0644\u064a: 0 | \u0627\u0644\u062c\u0627\u0647\u0632: 0' : 'Total: 0 | Ready: 0' });
  }
  const total = states.length;
  const ready = states.filter(s => s === 'ready').length;
  const percent = total === 0 ? null : Math.round((ready / total) * 100);
  const label = ar ? `\u0627\u0644\u0625\u062c\u0645\u0627\u0644\u064a: ${total} | \u0627\u0644\u062c\u0627\u0647\u0632: ${ready}` : `Total: ${total} | Ready: ${ready}`;
  return Object.freeze({ total, ready, percent, label });
}

