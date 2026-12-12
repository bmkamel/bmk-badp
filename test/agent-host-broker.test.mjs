import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createAgentHostBroker} from '../src/agent-host-broker.mjs';
import {createTeamModelBoundary} from '../src/team-model-boundary.mjs';
const sessionToken='a'.repeat(64);
const context={engine:'opencode',projectId:'fixture',taskId:'fixture-task',repository:'bmkamel/bmk-badp',baseSha:'a'.repeat(40),phase:'patch'};
const body={model:'badp-proposal',messages:[{role:'user',content:'Public source fixture'}]};
async function fixture(t,{maxCalls=2}={}){
 let active=true;
 const calls=[],reservations=[],records=[];
 const authorize=async c=>active&&Object.keys(context).every(k=>c[k]===context[k]);
 const db={prepare:()=>({bind:(...args)=>({run:async()=>{reservations.push(args);return {meta:{changes:1}};}})})};
 const boundary=createTeamModelBoundary({db,apiKey:'fixture-not-secret',authorize,record:async x=>records.push(x),fetcher:async(url,opts)=>{
  calls.push(JSON.parse(opts.body));return Response.json({usage:{cost:0},choices:[{finish_reason:'stop',message:{content:'{"patches":[]}'}}]});
 }});
 const broker=createAgentHostBroker({boundary,context,authorize,sessionToken,maxCalls});
 const url=await broker.start();t.after(()=>broker.close());
 const post=(value=body,token=sessionToken,path='/chat/completions')=>fetch(url+path,{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(value)});
 return {broker,url,post,calls,reservations,records,revoke:()=>{active=false;}};
}
test('actual loopback broker enforces session, route and task boundaries',async t=>{
 const f=await fixture(t);
 assert.match(f.url,/^http:\/\/127\.0\.0\.1:\d+\/v1$/);
 assert.equal((await f.post(body,'wrong')).status,403);
 assert.equal((await f.post(body,sessionToken,'/models')).status,404);
 assert.equal((await f.post({...body,model:'paid'})).status,400);
 assert.equal(f.calls.length,0);
 const reply=await f.post();assert.equal(reply.status,200);
 assert.equal((await reply.json()).choices[0].message.content,'{"patches":[]}');
 assert.equal(f.calls.length,1);assert.equal(f.reservations.length,1);assert.equal(f.records.length,1);
 assert.deepEqual(f.calls[0].provider.max_price,{prompt:0,completion:0,request:0});
 f.revoke();assert.equal((await f.post()).status,403);assert.equal(f.calls.length,1);
});
test('broker streams bounded output and stops at session quota',async t=>{
 const f=await fixture(t,{maxCalls:1});
 const r=await f.post({...body,stream:true});assert.equal(r.status,200);assert.match(await r.text(),/data: \[DONE\]/);
 assert.equal((await f.post()).status,429);assert.equal(f.calls.length,1);
});
test('broker rejects oversized and encoded requests without model use',async t=>{
 const f=await fixture(t);
 assert.equal((await f.post({...body,messages:[{role:'user',content:'x'.repeat(13000)}]})).status,413);
 const r=await fetch(f.url+'/chat/completions',{method:'POST',headers:{authorization:'Bearer '+sessionToken,'content-type':'application/json','content-encoding':'gzip'},body:'{}'});
 assert.equal(r.status,415);assert.equal(f.calls.length,0);
});
test('broker cannot restart after closure',async t=>{
 const f=await fixture(t);await f.broker.close();await assert.rejects(f.broker.start(),/broker_not_startable/);
});
