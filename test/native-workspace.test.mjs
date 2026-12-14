import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chatPage,chatScript} from '../preview/chat-page.mjs';
import {hasDashboardTaskCards} from '../src/dashboard-task-engineering.mjs';

test('native workspace renders both languages with unique controls and valid navigation targets',()=>{
  for(const [lang,dir] of [['en','ltr'],['ar','rtl']]){
    const html=chatPage(lang,'light');
    assert.match(html,new RegExp(`lang="${lang}" dir="${dir}" data-theme="light"`));
    const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(([,id])=>id);
    assert.equal(ids.length,new Set(ids).size);
    for(const [,id] of html.matchAll(/(?:href="#|for="|aria-labelledby=")([^"]+)"/g)){
      assert.ok(ids.includes(id),`missing target: ${id}`);
    }
    for(const [,id] of chatScript.matchAll(/\$\('([^']+)'\)/g)){
      assert.ok(ids.includes(id),`missing client control: ${id}`);
    }
    assert.ok(html.indexOf('id="composer"')<html.indexOf('id="engineering-heading"'));
    assert.match(html,/<input id="allow-ai" type="checkbox">/);
    assert.match(html,/<script src="\/dashboard\/chat\.js" defer>/);
    assert.match(html,/method="post" action="\/auth\/logout"/);
  }
});

test('task grid retains its existing engineering verifier and avoids crowded cards',()=>{
  const source=readFileSync(new URL('../preview/chat-page.mjs',import.meta.url),'utf8');
  assert.ok(hasDashboardTaskCards(source));
  assert.match(source,/@container \(max-width:480px\)\{#engineering-history\{grid-template-columns:minmax\(0,1fr\)/);
});


test('the bilingual workspace initializes one private preview with no default navigation or sandbox permissions',()=>{
  for(const lang of ['en','ar']){
    const html=chatPage(lang,'light');
    assert.match(html,/<section id="workspace-preview" class="panel" hidden aria-labelledby="workspace-preview-heading">/);
    const frame=[...html.matchAll(/<iframe\b[^>]*>/g)].map(([tag])=>tag);
    assert.equal(frame.length,1);
    assert.match(frame[0],/id="workspace-preview-frame"/);
    assert.match(frame[0],/sandbox=""/);
    assert.match(frame[0],/referrerpolicy="no-referrer"/);
    assert.doesNotMatch(frame[0],/\s(?:src|srcdoc)=|allow-(?:scripts|forms|same-origin)/);
    assert.match(html,/#workspace-preview-frame\{display:block;width:100%/);
  }
  assert.match(chatScript,/previewFrame\.src = '\/api\/chat\/' \+ id \+ '\/preview\/inline'/);
  assert.match(chatScript,/link\.href = '\/api\/chat\/'\+task\.id\+'\/preview'/);
  assert.match(chatScript,/link\.target = '_blank'/);
  assert.match(chatScript,/previewFrame\.removeAttribute\('src'\)/);
});


test('private preview offers bilingual responsive controls without changing its frame permissions',()=>{
  for(const [lang,phone,reload] of [['en','Phone','Reload preview'],['ar','موبايل','إعادة تحميل المعاينة']]){
    const source=chatPage(lang);
    assert.ok(source.includes(phone) && source.includes(reload));
    for(const size of ['phone','tablet','fit'])
      assert.ok(source.includes('data-size="'+size+'" aria-controls="workspace-preview-frame" aria-pressed="'+(size==='fit')+'"'));
    assert.match(source, /data-size=phone\] #workspace-preview-frame\{max-width:392px\}/);
    assert.match(source, /data-size=tablet\] #workspace-preview-frame\{max-width:642px\}/);
  }
  assert.match(chatScript,/new ResizeObserver\(updatePreviewWidth\)\.observe\(previewFrame\)/);
  assert.match(chatScript,/activePreviewId \+ '\/preview\/inline'/);
});


test('private preview identifies the selected task and keeps review evidence separate from deployment',()=>{
  for(const [lang,back,note] of [
    ['en','Back to task','Private preview. Deployment is not verified here.'],
    ['ar','الرجوع للمهمة','دي معاينة خاصة. النشر مش متحقق منه هنا.'],
  ]){
    const html=chatPage(lang);
    assert.ok(html.includes(back) && html.includes(note));
    assert.match(html,/<p id="workspace-preview-prompt" dir="auto"><\/p>/);
    assert.match(html,/<p id="workspace-preview-status" role="status"><\/p>/);
    assert.match(html,/<details id="workspace-preview-checks" hidden>/);
  }
  assert.match(chatScript,/api\('\/' \+ id, \{signal: request.signal\}\)/);
  assert.match(chatScript,/activePreviewId === id && evidenceRequest === request/);
  assert.match(chatScript,/result.state !== 'review'\) \{ closePreview\(false\)/);
});

test('task cards label owner, stage, tests and preview in Arabic and English and mark missing evidence unverified',()=>{
  for(const [lang,words] of [['en',['Owner','Stage','Tests','Review','Preview','Unverified','Active tasks','Not available yet','Replaced by a later release']],
    ['ar',['المسؤول','المرحلة','الاختبارات','المراجعة','المعاينة','غير متحقق','المهام النشطة','غير متاحة بعد','استُبدلت بإصدار أحدث']]]){
    const page=chatPage(lang,'dark');
    for(const word of words) assert.ok(page.includes(word)||chatScript.includes(word),`${lang}: ${word}`);
    assert.match(page,/data-state="active"/);
    assert.match(page,/<option value="active">/);
  }
  assert.match(chatScript,/workspace=\[\]/);
  assert.match(chatScript,/viewOf\(task\)/);
  assert.match(chatScript,/className='task-facts'/);
  assert.match(chatScript,/rel='noopener noreferrer'/);
});

test('mobile evidence links have a 44px touch target in both languages and themes',()=>{
  const selectors=['#engineering-inspection a','#engineering-discovery a','#history article a'];
  for(const lang of ['en','ar']) for(const theme of ['light','dark']){
    const html=chatPage(lang,theme);
    const css=html.match(/<style>([\s\S]*?)<\/style>/)?.[1];
    assert.ok(css,'workspace stylesheet must be present');
    for(const selector of selectors){
      const rule=[...css.matchAll(/([^{}]+)\{([^{}]+)\}/g)].find(([,group])=>
        group.split(',').some(part=>part.trim()===selector));
      assert.ok(rule,lang+'/'+theme+': '+selector);
      assert.match(rule[2],/(?:^|;)\s*display:\s*inline-flex\s*;/);
      assert.match(rule[2],/(?:^|;)\s*align-items:\s*center\s*;/);
      assert.match(rule[2],/(?:^|;)\s*min-height:\s*44px\s*;/);
    }
  }
});
