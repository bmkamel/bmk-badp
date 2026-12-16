// Offline fixture: real browser, real UI and handler, in-memory D1, no deployment credentials.
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
import {chatPage} from '../preview/chat-page.mjs';
import {controls} from '../src/research-controls.mjs';
import {renderResult,taskKind} from '../preview/chat-result.mjs';
import {officePage,officeScript} from '../preview/office-page.mjs';
import {officeState} from '../preview/office-state.mjs';
import {engineeringRoute} from '../preview/engineering.mjs';
import {officeChatRoute} from '../preview/office-chat.mjs';
const sql=new DatabaseSync(':memory:');
sql.exec(readFileSync('db/0013_engineering_model_tasks.sql','utf8'));
const env={GITHUB_ALLOWED_ID:'fixture',SOURCE_SHA:process.env.GITHUB_SHA,ENGINE_DB:{prepare:q=>({bind:(...args)=>({
 run:async()=>({meta:sql.prepare(q).run(...args)}),first:async()=>sql.prepare(q).get(...args)
})})}};
function exercise(){
 const wait=async fn=>{for(let i=0;i<120;i++){if(fn())return;await new Promise(r=>setTimeout(r,40));}throw Error('timeout '+fn);};
 const find=s=>document.querySelector(s);
 (async()=>{
  await wait(()=>find('.row[data-id="quality-lead"]'));
  find('.row[data-id="quality-lead"]').click();
  find('.role-talk').click();
  const send=text=>{find('#role-chat-input').value=text;find('#role-chat-form').requestSubmit();};
  send('/files');
  await wait(()=>find('#role-chat-list').textContent.includes('preview/office-state.mjs'));
  send(document.documentElement.lang==='ar'?'أضف اختبار متصفح للمكتب':'Add browser testing for the office');
  await wait(()=>/[a-f0-9-]{36}/.test(find('#role-task-status').textContent));
  find('#tab-shipped').click();
  if(find('#shipped-board').hidden)throw Error('missing delivery panel');
  const lang=document.documentElement.lang;
  const dashboard=document.createElement('iframe');
  dashboard.sandbox='allow-same-origin';
  dashboard.src='/dashboard-fixture/'+lang;
  dashboard.style='position:fixed;inset:0;height:700px;border:none;width:360px';
  await new Promise(resolve=>{dashboard.onload=resolve;document.body.append(dashboard);});
  const page=dashboard.contentDocument;
  page.querySelector('#engineering-discovery').innerHTML='<ul><li><details><summary>Evidence</summary></details></li></ul>';
  page.querySelector('#engineering-inspection').innerHTML='<a href="#logs">Logs</a>';
  page.querySelector('#engineering-discovery').insertAdjacentHTML('beforeend','<a href="#source">Source</a>');
  page.querySelector('#history').innerHTML='<article><div><a href="#result">Result</a></div></article>';
  for(const control of await (await fetch('/controls')).json()){
   const targets=[...page.querySelectorAll(control.selector)];
   if(targets.length!==control.selector.split(',').length)throw Error('missing targets '+control.selector);
   const heights=()=>targets.map(target=>target.getBoundingClientRect().height);
   if(control.pending){
    if(heights().some(h=>!h||h>=44))throw Error('no measured gap '+control.selector+' '+heights());
    const style=page.createElement('style');
    style.textContent=control.rule;
    page.head.append(style);
   }
   if(heights().some(h=>h<44))throw Error('undersized '+control.selector+' '+heights());
  }
  dashboard.remove();
  for(const kind of ['design','report']){
   const frame=document.createElement('iframe');
   frame.sandbox='allow-same-origin';
   frame.src='/generated/'+lang+'/'+kind;
   frame.style='position:fixed;inset:0;height:700px;border:none;width:360px';
   await new Promise(resolve=>{frame.onload=resolve;document.body.append(frame);});
   const doc=frame.contentDocument,root=doc.documentElement;
   if(root.lang!==lang||root.dir!==(lang==='ar'?'rtl':'ltr'))throw Error('locale '+kind);
   if(doc.querySelector('script, img')||!doc.querySelector('pre')?.textContent.includes('<img>'))throw Error('literal attachment');
   for(const width of [360,1024]){
    frame.style.width=width+'px';
    const panels=new Set();
    for(const mode of ['light','dark']){
     root.style.colorScheme=mode;
     const panel=doc.querySelector('section');
     panels.add(frame.contentWindow.getComputedStyle(panel).backgroundColor);
     if(kind==='design'){
      const cards=doc.querySelectorAll('details');
      if(cards.length!==3||!cards[0].open||cards[1].open)throw Error('initial disclosure');
      const control=cards[1].querySelector('summary');
      if(control.getBoundingClientRect().height<44)throw Error('small control');
      control.click();
      if(!cards[1].open||!cards[0].open||!cards[1].querySelector('p').offsetHeight)throw Error('disclosure failed');
      if((cards[0].offsetTop===cards[1].offsetTop)!==(width===1024))throw Error('grid layout');
      if(root.scrollWidth>root.clientWidth)throw Error('expanded overflow');
      control.click();
      if(cards[1].open)throw Error('disclosure did not close');
     }else if([...doc.querySelectorAll('dd')].map(n=>n.textContent).join(',')!=='7,3,0,1,2')throw Error('report counts');
     if(root.scrollWidth>root.clientWidth)throw Error('overflow '+kind+' '+width);
    }
    if(panels.size!==2)throw Error('theme did not change');
   }
   frame.remove();
  }
  await fetch('/result/pass');
 })().catch(e=>{fetch('/result/'+encodeURIComponent(e.message))});
}
let origin,finish;
const server=createServer(async(req,res)=>{
 if(req.url.startsWith('/result/')){finish(decodeURIComponent(req.url.slice(8)));res.end();return;}
 const send=(type,value)=>{res.setHeader('Content-Type',type+';charset=utf-8');res.end(value);};
 if(req.url==='/dashboard/office.js')return send('text/javascript',officeScript+'\n;('+exercise.toString()+')();');
 if(req.url==='/api/office')return send('application/json',JSON.stringify(officeState()));
 if(req.url==='/api/engineering'||req.url==='/api/office/chat'){
  const parts=[];for await(const part of req)parts.push(part);
  const handler=req.url==='/api/engineering'?engineeringRoute:officeChatRoute;
  const reply=await handler(new Request(origin+req.url,{method:'POST',headers:req.headers,body:Buffer.concat(parts)}),env,{});
  res.statusCode=reply.status;return send('application/json',await reply.text());
 }
 if(req.url==='/controls'){
  const ui=readFileSync('preview/chat-page.mjs','utf8');
  return send('application/json',JSON.stringify(controls.filter(c=>['workspace-link','evidence-summary','evidence-links'].includes(c.id))
   .map(c=>({selector:c.selector,rule:c.rule,pending:c.missing(ui)}))));
 }
 if(/^\/dashboard-fixture\/(ar|en)$/.test(req.url)){
  res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'");
  return send('text/html',chatPage(req.url.slice(-2),'light'));
 }
 const fixture=/^\/generated\/(ar|en)\/(design|report)$/.exec(req.url);
 if(fixture){
  const prompt=fixture[1]==='ar'?(fixture[2]==='design'?'صمم صفحة':'تقرير المهام'):fixture[2];
  const task={prompt,attachment_name:'x'.repeat(160),attachment_text:'<img>'};
  res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'");
  return send('text/html',renderResult({task,kind:taskKind(prompt),metrics:{queued:7,running:3,review:1,blocked:2}}));
 }
 if(['/en','/ar'].includes(req.url))return send('text/html',officePage(req.url.slice(1)));
 res.writeHead(404).end();
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
origin='http://127.0.0.1:'+server.address().port;
try{
 for(const [lang,width] of [['en',1280],['ar',390]]){
  for(let attempt=1;attempt<=2;attempt++){
  const dir=mkdtempSync(join(tmpdir(),'badp-qa-'));
  try{
   const result=new Promise(resolve=>{finish=resolve;});
   const browser=spawn(process.env.CHROME_BIN||'google-chrome',
    ['--headless=new','--disable-gpu','--disable-webgl','--disable-background-networking','--no-first-run','--user-data-dir='+dir,
     '--window-size='+width+',850',origin+'/'+lang],{stdio:'ignore'});
   const exit=once(browser,'exit');
   const timer=setTimeout(()=>finish('timeout'),60000);
   try{
    const status=await Promise.race([result,exit.then(([code])=>'browser exited '+code)]);
    assert.equal(status,'pass');
   }finally{
    clearTimeout(timer);
    browser.kill();
    await exit;
    await new Promise(resolve=>setTimeout(resolve,800));
   }
   console.log('Mobile workspace, disclosure and all three evidence link groups passed (pending rules simulated)',lang);
   console.log('Generated design and report passed, 360/1024 light/dark',lang);
   console.log('Office directory, local file lookup, team intake and delivery panel passed',lang,width);
   break;
  }catch(error){
   if(attempt===2||!/timeout|browser exited/.test(String(error?.message??error)))throw error;
   console.log('Browser QA transient failure, retrying once',lang,String(error.message).slice(0,120));
  }finally{rmSync(dir,{recursive:true,force:true,maxRetries:10,retryDelay:200});}
  }
 }
 assert.ok(sql.prepare("SELECT count(*) n FROM engineering_intake WHERE command LIKE '%(@quality-lead)'").get().n>=2,'team intake exercised in both languages');
}finally{server.close();}
