import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import test from 'node:test';
import {mobileSendAnchor,previewHeightAnchor} from '../src/dashboard-task-engineering.mjs';
import {openModelProfiles,createLocalOllamaProbe,qualifyOpenModel} from '../src/open-weight-models.mjs';

const source=mobileSendAnchor+'\n';
const revision='a'.repeat(40), pinned='b'.repeat(64), path='preview/chat-page.mjs';
const goodRule='@media (max-width: 560px) { #send { width: 100%; min-height: 52px; } }';
const patch=replace=>({patches:[{path,find:mobileSendAnchor,replace:mobileSendAnchor+'\n'+replace}]});
function fixture(answer,options={}){
 const calls=[];
 const adapter=async(url,init)=>{
  calls.push([url,init]);
  if(url.endsWith('/api/tags')){
   return Response.json({models:[{name:options.name,digest:options.digest??pinned,...options.remote}]});
  }
  const args=JSON.parse(init.body);
  return Response.json({model:args.model,done:true,done_reason:'stop',message:{role:'assistant',content:JSON.stringify(await answer(args)),...options.message}});
 };
 return {calls,adapter};
}
test('all four profiles hit the local adapter and their own independent qualification gate',async()=>{
 for(const [id,profile] of Object.entries(openModelProfiles)){
  const {calls,adapter}=fixture(args=>profile.role==='review-only'?
   {verdict:args.messages[1].content.includes('24px')?'reject':'accept'}:
    profile.role==='bounded-ui'?{breakpoint:560,height:52}:patch(goodRule),{name:profile.model});
  const infer=createLocalOllamaProbe({id,expectedDigest:'sha256:'+pinned,fetcher:adapter});
  const result=await qualifyOpenModel({id,revision,source,infer});
  assert.equal(result.productionAuthorized,false);
  assert.equal(result.verificationPassed,true);
  assert.equal(result.model,profile.model);
  assert.equal(calls.length,profile.role==='review-only'?4:2);
  for(const [url,init] of calls){
   assert.match(url,/^http:\/\/127\.0\.0\.1:11434\/api\/(?:chat|tags)$/);
   assert.equal(init.redirect,'error');
   if(init.body){
    const body=JSON.parse(init.body);
    assert.equal(body.options.num_predict,profile.tokens);
    assert.equal(body.stream,false);
    assert.equal(body.keep_alive,0);
    assert.equal(body.model,profile.model);
    assert.equal(body.tools,undefined);
    assert.equal(init.headers.authorization,undefined);
   }
  }
 }
});

test('rejects unlisted or changed weights before sending any prompt',async()=>{
 for(const options of [{digest:'c'.repeat(64)},{remote:{remote_host:'https://example.com'}},{name:'qwen2.5-coder:1.5b-cloud'}]){
  const {calls,adapter}=fixture(()=>assert.fail('wrong weights must not receive a prompt'),{name:openModelProfiles['qwen-coder-1.5b'].model,...options});
  const infer=createLocalOllamaProbe({id:'qwen-coder-1.5b',expectedDigest:pinned,fetcher:adapter});
  await assert.rejects(qualifyOpenModel({id:'qwen-coder-1.5b',revision,source,infer}),/digest_mismatch/);
  assert.equal(calls.length,1);
 }
 assert.throws(()=>createLocalOllamaProbe({id:'gpt-oss:20b-cloud',expectedDigest:pinned}),/invalid_local_probe_config/);
 assert.throws(()=>createLocalOllamaProbe({id:'toString',expectedDigest:pinned}),/invalid_local_probe_config/);
});

test('bad edits, out-of-bounds values and a reviewer that never rejects cannot pass',async()=>{
 for(const [id,reply] of [
  ['qwen-coder-1.5b',{breakpoint:900,height:52}],
  ['qwen-coder-7b',patch(goodRule+'\nbody{display:none}')],
  ['qwen3-coder-30b',{patches:[]}],
  ['gpt-oss-20b',{verdict:'accept'}],
 ]){
  await assert.rejects(qualifyOpenModel({id,revision,source,infer:async()=>JSON.stringify(reply)}));
 }
});

test('native HTTP adapter talks to an actual loopback fixture and refuses tool calls',async t=>{
 const id='qwen-coder-1.5b',model=openModelProfiles[id].model;
 const server=createServer((req,res)=>{
  res.setHeader('content-type','application/json');
  if(req.url==='/api/tags')res.end(JSON.stringify({models:[{name:model,digest:pinned}]}));
  else res.end(JSON.stringify({model,done:true,done_reason:'stop',
   message:{role:'assistant',content:'{"breakpoint":560,"height":52}',tool_calls:[{function:{name:'unexpected'}}]}}));
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>server.close());
 const infer=createLocalOllamaProbe({id,expectedDigest:pinned,port:server.address().port});
 await assert.rejects(qualifyOpenModel({id,revision,source,infer}),/invalid_local_model_output/);
});

test('CPU qualification uses canonical pinned checkpoints, refuses unknown input and checks resources first', async()=>{
 const {cpuProfile,verifyCapacity,llamaResponseFormat}=await import('../scripts/open-weight-cpu-manifest.mjs');
 for(const id of Object.keys(openModelProfiles)){
  const profile=cpuProfile(id);
  assert.match(profile.digest,/^[a-f0-9]{64}$/);
  assert.match(profile.url,/^https:\/\/huggingface\.co\/[A-Za-z0-9.-]+\/[A-Za-z0-9.-]+\/resolve\/[a-f0-9]{40}\/[A-Za-z0-9_.-]+\.gguf$/);
  assert.doesNotThrow(()=>verifyCapacity(profile,{diskBytes:profile.bytes+536870912,memKiB:profile.memoryMiB*1024}));
  assert.throws(()=>verifyCapacity(profile,{diskBytes:profile.bytes-1,memKiB:profile.memoryMiB*1024}),/insufficient/);
  assert.throws(()=>verifyCapacity(profile,{diskBytes:profile.bytes+536870912,memKiB:profile.memoryMiB*1024-1}),/insufficient/);
 }
 assert.throws(()=>cpuProfile('https://example.com'),/unknown_cpu_profile/);
 const schema={type:'object',properties:{patches:{type:'array'}}};
 assert.deepEqual(llamaResponseFormat(schema).json_schema.schema,schema);
});

test('benchmark asks Qwen for one bounded decision and emits the exact verified patch',async()=>{
 const id='qwen-coder-7b',kind='dashboard-preview-adaptive-height';
 const source=previewHeightAnchor+'\n';
 let valid;
 for(const value of [55,65]){
  await qualifyOpenModel({id,revision,source,kind,onProposal:patch=>{valid=JSON.parse(patch);},infer:async({schema})=>{
   assert.deepEqual(Object.keys(schema.properties),['viewportPercent']);
   return JSON.stringify({viewportPercent:value});
  }});
  assert.deepEqual(valid,{patches:[{path,find:previewHeightAnchor,replace:previewHeightAnchor+'\n#workspace-preview-frame { height: clamp(280px, '+value+'dvh, 640px); }'}]});
 }
 for(const reply of ['', '{"viewportPercent":75}', '{"viewportPercent":"60"}', '{"viewportPercent":60,"patches":[]}', '{"viewportPercent":60.5}']){
  await assert.rejects(qualifyOpenModel({id,revision,source,kind,infer:async()=>reply,onProposal:()=>assert.fail('rejected decision must not produce a patch')}));
 }
});
