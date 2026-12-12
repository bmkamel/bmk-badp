import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createAgentProtocol} from '../src/agent-protocol.mjs';
import {createTeamModelBoundary} from '../src/team-model-boundary.mjs';
const context={engine:'opencode',projectId:'fixture',taskId:'task-1',repository:'bmkamel/bmk-badp',baseSha:'a'.repeat(40),phase:'patch'};
const body={model:'badp-proposal',messages:[{role:'user',content:'Fix public fixture'}]};
const req=(b=body,path='/v1/chat/completions')=>new Request('http://localhost'+path,{method:'POST',body:JSON.stringify(b)});
function fixture({allow=true,quota=true,maxCalls=2,cost=0}={}){
 const calls=[],records=[],reservations=[];
 const db={prepare:()=>({bind:(...args)=>({run:async()=>{reservations.push(args);return {meta:{changes:quota?1:0}};}})})};
 const boundary=createTeamModelBoundary({db,apiKey:'fixture-provider-key',authorize:async c=>c.taskId===context.taskId&&allow,record:async e=>records.push(e),fetcher:async(url,opts)=>{calls.push({url,body:JSON.parse(opts.body)});return Response.json({usage:{cost},choices:[{finish_reason:'stop',message:{content:'{"patches":[]}'}}]});}});
 const adapter=createAgentProtocol({boundary,context,authorize:async()=>allow,maxCalls});
 return {adapter,calls,records,reservations};
}
test('protocol invokes actual shared budget boundary and wraps JSON proposal',async()=>{
 const f=fixture(),r=await f.adapter.handle(req());assert.equal(r.status,200);
 assert.equal((await r.json()).choices[0].message.content,'{"patches":[]}');
 assert.equal(f.reservations.length,1);assert.equal(f.calls.length,1);assert.equal(f.records[0].taskId,context.taskId);
 assert.deepEqual(f.calls[0].body.provider.max_price,{prompt:0,completion:0,request:0});
});
test('SSE compatibility and hard task limit',async()=>{
 const f=fixture({maxCalls:1});const r=await f.adapter.handle(req({...body,stream:true}));assert.equal(r.status,200);assert.match(r.headers.get('content-type'),/text\/event-stream/);assert.match(await r.text(),/data: \[DONE\]/);
 assert.equal((await f.adapter.handle(req())).status,429);assert.equal(f.calls.length,1);
});
test('rejects alternate models, agent authority, tool execution and secrets before quota reservation',async()=>{
 const f=fixture();for(const b of [{...body,model:'paid'},{...body,taskId:'other'},{...body,tools:[{type:'function'}]},{...body,messages:[{role:'tool',content:'x'}]},{...body,messages:[{role:'user',content:'ghp_12345678901234567890'}]}])assert.equal((await f.adapter.handle(req(b))).status,400);
 assert.equal((await f.adapter.handle(req(body,'/other'))).status,404);
 assert.equal(f.reservations.length,0);assert.equal(f.calls.length,0);
});
test('authorization, shared quota and provider cost fail closed',async()=>{
 for(const [opts,status] of [[{allow:false},403],[{quota:false},503],[{cost:0.1},503]]){
  const f=fixture(opts);assert.equal((await f.adapter.handle(req())).status,status);
  if(!opts.cost)assert.equal(f.calls.length,0);
 }
});
test('bounds body and rejects concurrent requests',async()=>{
 const f=fixture();assert.equal((await f.adapter.handle(req({...body,messages:[{role:'user',content:'x'.repeat(13000)}]}))).status,413);
 const first=f.adapter.handle(req());assert.equal((await f.adapter.handle(req())).status,429);assert.equal((await first).status,200);
});
test('revocation during provider call suppresses output',async()=>{
 let allowed=true;const adapter=createAgentProtocol({context,authorize:async()=>allowed,boundary:{generate:async()=>{allowed=false;return '{}';}}});
 assert.equal((await adapter.handle(req())).status,403);
});
