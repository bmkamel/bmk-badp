// Offline fixture: real browser, real UI and handler, in-memory D1, no deployment credentials.
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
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
  await wait(()=>find('.row[data-id="browser-qa"]'));
  find('.row[data-id="browser-qa"]').click();
  find('.role-talk').click();
  const send=text=>{find('#role-chat-input').value=text;find('#role-chat-form').requestSubmit();};
  send('/files');
  await wait(()=>find('#role-chat-list').textContent.includes('preview/office-state.mjs'));
  send(document.documentElement.lang==='ar'?'أضف اختبار متصفح للمكتب':'Add browser testing for the office');
  await wait(()=>/[a-f0-9-]{36}/.test(find('#role-task-status').textContent));
  find('#tab-shipped').click();
  if(find('#shipped-board').hidden)throw Error('missing delivery panel');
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
 if(['/en','/ar'].includes(req.url))return send('text/html',officePage(req.url.slice(1)));
 res.writeHead(404).end();
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
origin='http://127.0.0.1:'+server.address().port;
try{
 for(const [lang,width] of [['en',1280],['ar',390]]){
  const dir=mkdtempSync(join(tmpdir(),'badp-qa-'));
  try{
   const result=new Promise(resolve=>{finish=resolve;});
   const browser=spawn(process.env.CHROME_BIN||'google-chrome',
    ['--headless=new','--disable-gpu','--disable-webgl','--disable-background-networking','--no-first-run','--user-data-dir='+dir,
     '--window-size='+width+',850',origin+'/'+lang],{stdio:'ignore'});
   const exit=once(browser,'exit');
   const timer=setTimeout(()=>finish('timeout'),20000);
   try{
    const status=await Promise.race([result,exit.then(([code])=>'browser exited '+code)]);
    assert.equal(status,'pass');
   }finally{
    clearTimeout(timer);
    browser.kill();
    await exit;
    await new Promise(resolve=>setTimeout(resolve,800));
   }
   console.log('Office directory, local file lookup, team intake and delivery panel passed',lang,width);
  }finally{rmSync(dir,{recursive:true,force:true,maxRetries:10,retryDelay:200});}
 }
 assert.equal(sql.prepare("SELECT count(*) n FROM engineering_intake WHERE command LIKE '%(@browser-qa)'").get().n,2);
}finally{server.close();}
