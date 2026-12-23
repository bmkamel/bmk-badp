export function taskKind(prompt) {
  if (/تقرير|إحصاء|احصاء|تصدير|\b(?:report|metrics|statistics|analytics|summary)\b/iu.test(prompt)) return 'report';
  if (/برمج|أصلح|اصلاح|إصلاح|مستودع|كود|شيفرة|اختبار|\b(?:code|implement|fix|debug|refactor|repository|test|programming)\b/iu.test(prompt)) return 'code';
  if (/تصميم|صمّم|صمم|واجهة|واجهه|صفحة|معاينة|موقع|\b(?:design|page|preview|html|website|ui|interface)\b/iu.test(prompt)) return 'design';
  return 'general';
}

export const html = text => String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  .replaceAll('"','&quot;').replaceAll("'",'&#39;').replaceAll('(','&#40;');

export function renderResult({task, kind, advice, metrics}) {
  const ar = /\p{Script=Arabic}/u.test(task.prompt);
  const t = (en, arabic) => ar ? arabic : en;
  const labels = {report:t('Task report','تقرير المهام'),code:t('Programming draft','مسودة برمجية'),
    design:t('Interface concept','تصور للواجهة'),general:t('Request assessment','معالجة الطلب')};
  const title = labels[kind];
  const result = advice ? '<section><h2>'+t('AI draft','مسودة الذكاء الاصطناعي')+'</h2><pre>'+html(advice)+'</pre></section>' : '';
  const dataset = kind === 'report' && task.attachment_name
    ? '<p>'+t('The attachment is shown below. The counts describe BADP tasks only.','المرفق ظاهر أدناه. الأعداد تخص مهام BADP فقط.')+'</p>' : '';
  const names = {queued:t('Queued','في الانتظار'),running:t('Running','قيد التنفيذ'),paused:t('Paused','متوقفة'),
    review:t('Ready for review','جاهزة للمراجعة'),blocked:t('Blocked','متعذرة')};
  const health = metricsHealth(metrics, ar ? 'ar' : 'en');
  const healthLabel = kind === 'report' ? '<p>' + health.label + '</p>' : '';
  const parts = {
    report: '<section><h2>'+t('Recorded BADP task counts','أعداد مهام BADP المسجلة')+'</h2><dl>'+
      Object.entries(names).map(([state,label])=>'<div><dt>'+label+'</dt><dd>'+html(metrics?.[state]??0)+'</dd></div>').join('')+
      '</dl>'+metricsNotice(metrics, ar?'ar':'en')+dataset+healthLabel+'</section>',
    code: '<section><h2>'+t('Implementation and verification','خطة التنفيذ والتحقق')+'</h2><ol>'+
      t('<li>Identify the repository, target files and expected behavior.</li><li>Prepare a scoped change and test it against the current baseline.</li><li>Review the diff and test evidence before publication.</li>',
        '<li>حدّد المستودع والملفات المستهدفة والسلوك المطلوب.</li><li>جهّز تعديلًا محدد النطاق واختبره على الإصدار الحالي.</li><li>راجع التغيير وأدلة الاختبار قبل النشر.</li>')+
      '</ol><p>'+t('Repository status: no change submitted.','حالة المستودع: لم يُرسل تعديل.')+'</p></section>',
    design: '<section class="concept"><p class="concept-tag">'+t('Interactive wireframe · not published','نموذج أولي تفاعلي · غير منشور')+
      '</p><h2>'+t('Page structure','هيكل الصفحة')+'</h2><p>'+
      t('Open a section to explore the layout. This is a sample structure, not a working app.','افتح أي قسم عشان تشوف تفاصيل التصميم. ده نموذج توضيحي، مش تطبيق كامل.')+
      '</p><div class="concept-grid"><details open><summary>'+t('Overview','نظرة عامة')+
      '</summary><p>'+t('Introduce the purpose and primary action.','اعرض الغرض والإجراء الرئيسي.')+
      '</p></details><details><summary>'+t('Content','المحتوى')+
      '</summary><p>'+t('Show the information and tasks that matter most.','اعرض أهم المعلومات والمهام.')+
      '</p></details><details><summary>'+t('Help','المساعدة')+'</summary><p>'+
      t('Explain what people can do next.','وضّح للمستخدم يقدر يعمل إيه بعد كده.')+'</p></details></div></section>',
    general: advice ? '' : '<section><h2>'+t('Next step','الخطوة التالية')+'</h2><p>'+
      t('Describe the expected result and include any necessary context. To request an AI draft, enable public-command sharing when sending a public request.',
        'صف النتيجة المطلوبة وأضف السياق اللازم. للحصول على مسودة بالذكاء الاصطناعي، فعّل مشاركة الأمر العام عند إرسال طلب قابل للمشاركة.')+'</p></section>',
  };
  const attachment = task.attachment_name
    ? '<section><h2>'+html(task.attachment_name)+'</h2><pre>'+html(task.attachment_text)+'</pre></section>' : '';
  return '<!doctype html><html data-badp-gap="benchmark-custom-domains" data-badp-maintenance="keyboard-focus" lang="'+(ar?'ar':'en')+'" dir="'+(ar?'rtl':'ltr')+'"><meta charset="utf-8">'+
    '<meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+'</title><span class=\"status\">unverified</span>'+
    `<style>
    :root{color-scheme:light dark;--canvas:#f0f5fb;--ink:#10233e;--panel:white;--line:#cbd8e6;--accent:#24476a;--radius:16px}
    @supports(color:light-dark(white,black)){
      :root{--canvas:light-dark(#f0f5fb,#091421);--ink:light-dark(#10233e,#edf4fc);--panel:light-dark(white,#172940);
        --line:light-dark(#cbd8e6,#546981);--accent:light-dark(#24476a,#a3d5ff)}
    }
    body{background:var(--canvas);color:var(--ink);font:16px system-ui;margin:0;overflow-wrap:anywhere}
    main{max-width:760px;margin:auto;padding:clamp(12px,4vw,24px)}
    header,section{background:var(--panel);border:1px solid var(--line);border-radius:var(--radius);padding:20px;margin:14px 0}
    header{background:#122740;color:white}
    h1{margin:0}pre{white-space:pre-wrap}dl div{padding:9px;border-bottom:1px solid var(--line);display:flex;justify-content:space-between}
    dd{margin-inline-start:12px;font-variant-numeric:tabular-nums}
    .concept-tag{margin:0;color:var(--accent);font-weight:700}
    .concept-grid{display:grid;gap:10px}
    .concept-grid details{border:1px solid var(--line);border-radius:10px;background:var(--canvas);padding:0 12px;min-width:0}
    .concept-grid summary{cursor:pointer;min-height:44px;padding-block:10px;font-weight:700}
    .concept-grid summary:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
    @media(min-width:550px){.concept-grid{grid-template-columns:repeat(3,minmax(0,1fr));align-items:start}}
    </style>`+'<main><header><h1>'+title+'</h1><p dir="auto">'+html(task.prompt)+
    '</p></header>'+parts[kind]+result+attachment+'</main></html>';
}

export function metricsHealth(metrics, lang) {
  const ar = lang === 'ar';
  const t = (en, arText) => ar ? arText : en;
  if (!metrics) return { verdict: 'unverified', label: t('Unverified', 'غير مؤكد') };
  const { blocked, paused, running } = metrics;
  if (blocked > 0) return { verdict: 'blocked', label: t('Blocked', 'متعذر') };
  if (paused > 0 && running === 0) return { verdict: 'paused', label: t('Paused', 'متوقف') };
  if (running > 0) return { verdict: 'active', label: t('Active', 'نشط') };
  return { verdict: 'idle', label: t('Idle', 'خامل') };
}

export function reportActions(metrics, lang) {
  const ar = lang === 'ar';
  const t = (en, arText) => ar ? arText : en;
  if (!metrics) return [t('Unverified action', 'إجراء غير مؤكد')];
  const { queued, running, paused, review, blocked } = metrics;
  if (blocked > 0) return [t('Unblock first', 'إلغاء الحظر أولاً')];
  if (paused > 0) return [t('Resume work', 'استئناف العمل')];
  if (review > 0) return [t('Review work', 'مراجعة العمل')];
  return [t('Start work', 'بدء العمل')];
}

export function resultNextAction(metrics, lang) {
  const ar = lang === 'ar';
  const t = (en, arText) => ar ? arText : en;
  if (!metrics) return { action: 'unverified', label: t('Unverified', 'غير مؤكد') };
  const { blocked, review, running, queued } = metrics;
  if (blocked > 0) return { action: 'unblock', label: t('Unblock', 'إلغاء الحظر') };
  if (review > 0) return { action: 'review', label: t('Review', 'مراجعة') };
  if (running > 0) return { action: 'wait', label: t('Wait', 'انتظار') };
  if (queued > 0) return { action: 'start', label: t('Start', 'بدء') };
  return { action: 'idle', label: t('Idle', 'خامل') };
}

export function metricsNotice(metrics, lang) {
  const ar = lang === 'ar';
  if (metrics && typeof metrics === 'object' &&
      Number.isFinite(metrics.queued) && Number.isFinite(metrics.running) &&
      Number.isFinite(metrics.paused) && Number.isFinite(metrics.review) &&
      Number.isFinite(metrics.blocked)) return '';
  return ar
    ? '<p dir="rtl">الأعداد غير مؤكدة ولا تعني صفرًا.</p>'
    : '<p>Counts are unverified and do not mean zero.</p>';
}

const _taskKindLabels = Object.freeze({
  report: Object.freeze({ en: 'Task report', ar: 'تقرير المهام' }),
  code: Object.freeze({ en: 'Programming draft', ar: 'مسودة برمجية' }),
  design: Object.freeze({ en: 'Interface concept', ar: 'تصور للواجهة' }),
  general: Object.freeze({ en: 'Request assessment', ar: 'معالجة الطلب' })
});

export function taskKindLabel(kind, lang) {
  return _taskKindLabels[kind] || _taskKindLabels.general;
}

export function metricsBoard(metrics, lang) {
  const ar = lang === 'ar';
  const t = (en, arText) => ar ? arText : en;
  const keys = ['queued', 'running', 'paused', 'review', 'blocked'];
  const labels = {
    queued: t('Queued', 'في الانتظار'),
    running: t('Running', 'قيد التنفيذ'),
    paused: t('Paused', 'متوقفة'),
    review: t('Ready for review', 'جاهزة للمراجعة'),
    blocked: t('Blocked', 'متعذرة')
  };
  const rows = keys.map(key => {
    let count = null;
    if (metrics && Number.isFinite(metrics[key]) && metrics[key] !== 0) {
      count = metrics[key];
    }
    return Object.freeze({ key, count, label: labels[key] });
  });
  return Object.freeze(rows);
}

export function adviceEmptyState(lang) {
  const dir = lang === 'ar' ? 'rtl' : 'ltr';
  const text = lang === 'ar'
    ? 'لا توجد نصائح بعد'
    : 'No advice yet';
  return '<section dir="' + dir + '"><h2>' + text + '</h2></section>';
}

export function resultSummaryBoard(metrics, lang) {
  const ar = lang === 'ar';
  const t = (en, arText) => ar ? arText : en;
  const keys = ['queued', 'running', 'paused', 'review', 'blocked'];
  let total = null;
  if (metrics && keys.every(k => Number.isFinite(metrics[k]))) {
    total = keys.reduce((s, k) => s + metrics[k], 0);
  }
  let active = null;
  if (metrics && Number.isFinite(metrics.running) && Number.isFinite(metrics.review)) {
    active = metrics.running + metrics.review;
  }
  const verdict = total === null ? 'unverified' : (active > 0 ? 'busy' : 'idle');
  const label = t('Result summary', 'ملخص النتائج');
  return Object.freeze({ total, active, verdict, label });
}

export function resultLoadBoard(metrics, lang) {
  const ar = lang === 'ar';
  const t = (en, arText) => ar ? arText : en;
  const queued = metrics && Number.isFinite(metrics.queued) ? metrics.queued : null;
  const review = metrics && Number.isFinite(metrics.review) ? metrics.review : null;
  const load = (queued !== null && review !== null) ? queued + review : null;
  const label = t('Load', 'الحمل');
  return Object.freeze({ queued, review, load, label });
}

export function resultClearBoard(metrics, lang) {
  const ar = lang === 'ar';
  const t = (en, arText) => ar ? arText : en;
  const blocked = metrics && Number.isFinite(metrics.blocked) ? metrics.blocked : null;
  const running = metrics && Number.isFinite(metrics.running) ? metrics.running : null;
  const clear = blocked === null ? null : (blocked === 0 ? true : false);
  const label = t('Clear board', 'لوحة واضحة');
  return Object.freeze({ blocked, running, clear, label });
}

export function resultAttentionBoard(metrics, lang) {
  const ar = lang === 'ar';
  const t = (en, arText) => ar ? arText : en;
  const blocked = metrics && Number.isFinite(metrics.blocked) ? metrics.blocked : null;
  const paused = metrics && Number.isFinite(metrics.paused) ? metrics.paused : null;
  let attention;
  if (blocked === null || paused === null) {
    attention = null;
  } else if (blocked > 0 || paused > 0) {
    attention = true;
  } else {
    attention = false;
  }
  const label = t('Result attention board', 'لوحة انتباه النتيجة');
  return Object.freeze({ blocked, paused, attention, label });
}

export function resultRunningBoard(metrics, lang) {
  const ar = lang === 'ar';
  const t = (en, arText) => ar ? arText : en;
  const running = metrics && Number.isFinite(metrics.running) ? metrics.running : null;
  const review = metrics && Number.isFinite(metrics.review) ? metrics.review : null;
  const active = (running !== null && review !== null) ? running + review : null;
  const label = t('Result summary', 'ملخص النتائج');
  return Object.freeze({ running, review, active, label });
}

export function resultHaltedBoard(metrics, lang) {
  const ar = lang === 'ar';
  const t = (en, arText) => ar ? arText : en;
  const paused = metrics && Number.isFinite(metrics.paused) ? metrics.paused : null;
  const blocked = metrics && Number.isFinite(metrics.blocked) ? metrics.blocked : null;
  const halted = (paused === null || blocked === null) ? null : paused + blocked;
  const label = halted === null ? t('Unverified', 'غير مؤكد') : t('Halted', 'متوقف');
  return Object.freeze({ paused, blocked, halted, label });
}

export function resultQueuedBoard(metrics, lang) {
  const ar = lang === 'ar';
  const t = (en, arText) => ar ? arText : en;
  const queued = metrics && Number.isFinite(metrics.queued) ? metrics.queued : null;
  const review = metrics && Number.isFinite(metrics.review) ? metrics.review : null;
  const waiting = (queued !== null && review !== null) ? queued + review : null;
  const label = waiting !== null ? t('Waiting', 'في الانتظار') : t('Unverified', 'غير مؤكد');
  return Object.freeze({ queued, review, waiting, label });
}
