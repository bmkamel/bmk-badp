import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createRotatingInfer,routeOrder,classifyRouteError,freeRoutes} from '../src/free-route-rotation.mjs';

const memoryDb=()=>{
 const sql=new DatabaseSync(':memory:');
 sql.exec(readFileSync(new URL('../db/0021_free_model_budget.sql',import.meta.url),'utf8'));
 return {sql,db:{prepare:q=>({bind:(...args)=>({run:()=>({meta:{changes:Number(sql.prepare(q).run(...args).changes)}})})})}};
};
const ok=content=>new Response(JSON.stringify({choices:[{finish_reason:'stop',message:{content}}],usage:{cost:0,prompt_tokens:5,completion_tokens:5}}));
const msgs=[{role:'system',content:'s'},{role:'user',content:'u'}];
const agent={id:'planner',tier:'large'};

test('routes are free providers only and end at the local open-weight model',()=>{
 assert.deepEqual(routeOrder('large').map(r=>r.id),['cerebras-120b','groq-120b','groq-20b','cerebras-qwen','workers-ai-gemma','sambanova-120b','zai-glm-flash','zai-glm-45-flash','gemini-flash','gemini-flash-lite','nvidia-llama-70b','deepinfra-llama-70b','cohere-command-a','openrouter-free','ovh-gpt-oss-120b','llm7-gpt-oss-20b','pollinations-fast','local-qwen-7b']);
 assert.deepEqual(routeOrder('small').map(r=>r.id),['cerebras-qwen','groq-20b','groq-120b','cerebras-120b','workers-ai-gemma','sambanova-120b','zai-glm-flash','zai-glm-45-flash','gemini-flash','gemini-flash-lite','cohere-command-a','nvidia-llama-70b','deepinfra-llama-70b','openrouter-free','llm7-gpt-oss-20b','pollinations-fast','ovh-gpt-oss-120b','local-qwen-7b']);
 assert.ok(freeRoutes.every(r=>['cerebras','groq','workers-ai','sambanova','zai','gemini','nvidia','deepinfra','cohere','ovh','llm7','pollinations','openrouter-free','local'].includes(r.provider)));
 assert.equal(classifyRouteError('cerebras_rate_limit'),'rate');
 assert.equal(classifyRouteError('cerebras_quota_denied'),'quota');
 assert.equal(classifyRouteError('cerebras_unavailable'),'outage');
 assert.equal(classifyRouteError('cerebras_not_authorized'),'quota','a rejected key rests the route and rotation moves on');
 assert.equal(classifyRouteError('cloud_auth_rejected'),'auth','an invalid OpenRouter key should disable only that route for today');
 assert.equal(classifyRouteError('invalid_cerebras_response'),'outage');
 assert.throws(()=>routeOrder('premium'),/invalid_route_tier/);
 assert.equal(classifyRouteError('groq_rate_limit'),'rate');
 assert.equal(classifyRouteError('cloud_quota_denied'),'quota');
 assert.equal(classifyRouteError('cloud_cost_unverified'),'fatal');
 assert.equal(classifyRouteError('possible_secret'),'fatal');
});

test('rate limits cool down, quotas wait for the next UTC day, then rotation resumes',async()=>{
 const {sql,db}=memoryDb();
 let clock=Date.parse('2026-12-14T10:00:00Z');
 const seen=[];
 let groqLimited=true;
 const fetcher=async(url,init)=>{
  const model=JSON.parse(init.body).model;seen.push(model);
  const host=new URL(url).hostname;
  if(host==='api.groq.com')return groqLimited?new Response('{}',{status:429}):ok('{"from":"groq"}');
  if(['openrouter.ai','oai.endpoints.kepler.ai.cloud.ovh.net','api.llm7.io','text.pollinations.ai'].includes(host))return new Response('{}',{status:429});
  return ok('{"from":"local"}');
 };
 try{
  const r=createRotatingInfer({db,keys:{groq:'gsk-x',openrouter:'or-x'},groqFreeVerified:true,localPort:18739,fetcher,now:()=>clock});
  const first=await r.infer({agent,messages:msgs});
  assert.equal(first.route,'local-qwen-7b','never stops: falls through to the local model');
  assert.deepEqual(seen,['openai/gpt-oss-120b','openai/gpt-oss-20b','openrouter/free','gpt-oss-120b','gpt-oss:20b','openai-fast','qwen-coder-7b-pinned'],'keyless emergency routes are tried before the local model');
  assert.equal(r.status()['groq-120b'],'cooling');
  seen.length=0;
  await r.infer({agent,messages:msgs});
  assert.deepEqual(seen,['qwen-coder-7b-pinned'],'cooling routes are skipped without a request');
  clock+=61000;groqLimited=false;seen.length=0;
  assert.equal((await r.infer({agent,messages:msgs})).route,'groq-120b');
 }finally{sql.close();}
});

test('a quota denial blocks that route until the next UTC day; other models keep working',async()=>{
 const {sql,db}=memoryDb();
 let clock=Date.parse('2026-12-14T23:00:00Z');
 const fetcher=async(url,init)=>ok('{"m":"'+JSON.parse(init.body).model+'"}');
 try{
  const r=createRotatingInfer({db,keys:{groq:'gsk-x'},groqFreeVerified:true,fraction:0.002,fetcher,now:()=>clock});
  // 0.2% of 200K tokens = 400 tokens per model per day; realistic estimate
  // (~768 typical completion) still exceeds it, so keyed admission denies at
  // once and the keyless rescue route answers using the critical reserve.
  assert.equal((await r.infer({agent,messages:msgs,priority:'critical'})).route,'ovh-gpt-oss-120b');
  assert.equal(r.status()['groq-120b'],'cooling');
  clock=Date.parse('2026-12-15T00:00:01Z');
  assert.equal(r.status()['groq-120b'],'ready','quota block lifts at the UTC day boundary');
 }finally{sql.close();}
});

test('OpenRouter credential rejection is recorded distinctly and falls over to another approved free provider',async()=>{
 const {sql,db}=memoryDb();
 let clock=Date.parse('2026-12-14T10:00:00Z');
 const seen=[],records=[];
 const fetcher=async(url)=>{
  seen.push(new URL(url).host);
  if(url.includes('openrouter'))return new Response('{}',{status:401});
  return ok('{"from":"groq"}');
 };
 const feedback={
  order:async routes=>[...routes].sort((a,b)=>({"openrouter-free":0,"groq-120b":1}[a.id]??2)-({"openrouter-free":0,"groq-120b":1}[b.id]??2)),
  record:async(...entry)=>records.push(entry),
 };
 try{
  const r=createRotatingInfer({db,keys:{openrouter:'or-fixture',groq:'gsk-fixture'},groqFreeVerified:true,fetcher,now:()=>clock,feedback});
  const answer=await r.infer({agent,messages:msgs});
  assert.equal(answer.route,'groq-120b');
  assert.deepEqual(seen,['openrouter.ai','api.groq.com']);
  assert.equal(r.status()['openrouter-free'],'cooling');
  assert.ok(records.some(([route,,outcome])=>route==='openrouter-free'&&outcome==='auth_rejected'));
  const second=await r.infer({agent,messages:msgs});
  assert.equal(second.route,'groq-120b');
  assert.deepEqual(seen,['openrouter.ai','api.groq.com','api.groq.com'],'do not spend another OpenRouter reservation on the same rejected key that day');
  clock=Date.parse('2026-12-15T00:00:01Z');
  assert.equal(r.status()['openrouter-free'],'ready','recheck only after daily boundary, when an operator may have rotated its secret');
 }finally{sql.close();}
});

test('security, cost and contract failures stop instead of rotating',async()=>{
 const {sql,db}=memoryDb();
 const calls=[];
 const fetcher=async(url)=>{calls.push(url);return new Response(JSON.stringify({choices:[{finish_reason:'stop',message:{content:'{}'}}],usage:{cost:0.002}}));};
 try{
  const r=createRotatingInfer({db,keys:{openrouter:'or-x'},localPort:18739,fetcher});
  await assert.rejects(()=>r.infer({agent,messages:msgs}),/cloud_cost_unverified/);
  assert.equal(calls.length,1,'no fallback after a non-zero cost report');
 }finally{sql.close();}
});

test('one key per provider; no configured route (keyless excluded) means unconfigured, not paid',async()=>{
 const {sql,db}=memoryDb();
 try{
  assert.throws(()=>createRotatingInfer({db,keys:{groq:['gsk-a','gsk-b']}}),/one_key_per_provider/);
  const r=createRotatingInfer({db,keys:{groq:'gsk-x'},groqFreeVerified:false});
  await assert.rejects(()=>r.infer({agent,messages:msgs,allowedRouteIds:['groq-120b']}),/free_route_unconfigured/);
 }finally{sql.close();}
});

test('configured routes excluded by cooldown or persisted ranking report capacity exhaustion',async()=>{
 const {sql,db}=memoryDb();
 try{
  let calls=0;
  const fetcher=async()=>{calls++;return new Response('{}',{status:429});};
  const r=createRotatingInfer({db,keys:{openrouter:'or-x'},fetcher});
  await assert.rejects(()=>r.infer({agent,messages:msgs}),/free_capacity_exhausted/);
  await assert.rejects(()=>r.infer({agent,messages:msgs}),/free_capacity_exhausted/);
  assert.equal(calls,4,'OpenRouter plus the three keyless emergency routes, then all cooling');
  const filtered=createRotatingInfer({db,keys:{openrouter:'or-x'},fetcher,
   feedback:{order:async()=>[],record:async()=>{throw Error('unexpected attempt');}}});
  await assert.rejects(()=>filtered.infer({agent,messages:msgs}),/free_capacity_exhausted/);
  assert.equal(calls,4);
 }finally{sql.close();}
});

test('bounded agent repair preserves the two-message contract for Groq and OpenRouter',async()=>{
 const {askAgent}=await import('../src/free-agent-pipeline.mjs');
 for(const [provider,keys] of [['groq',{groq:'gsk-x'}],['openrouter-free',{openrouter:'or-x'}]]){
  const {sql,db}=memoryDb();
  const schema={type:'object',required:['answer']};
  let calls=0;
  const outcomes=[];
  try{
   const r=createRotatingInfer({db,keys,groqFreeVerified:true,now:()=>Date.UTC(2026,11,16,23),onAttempt:a=>outcomes.push(a.outcome),fetcher:async(_url,init)=>{
    calls++;
    const messages=JSON.parse(init.body).messages;
    assert.deepEqual(messages.map(m=>m.role),['system','user']);
    const request=JSON.parse(messages[1].content);
    assert.deepEqual(request.requiredOutputSchema,schema);
    assert.equal(request.task,'fixture');
    if(calls===1)return ok('{"answer":false}');
    assert.equal(request.repairFeedback.previousOutput,'{"answer":false}');
    assert.equal(request.repairFeedback.validationError,'answer must be true');
    return ok('{"answer":true}');
   }});
   const result=await askAgent(r.infer,{...agent,role:'planner',system:'Fixture agent.',schema},{task:'fixture'},v=>{
    if(v.answer!==true)throw Error('answer must be true');
    return v;
   });
   assert.equal(result.provider,provider);
   assert.equal(result.repaired,true);
   assert.deepEqual(result.value,{answer:true});
   assert.equal(calls,2);
   assert.deepEqual(outcomes,['invalid_proposal','validated']);
   assert.equal(sql.prepare('select sum(requests) n from ai_model_daily_budget').get().n,2);
  }finally{sql.close();}
 }
});

test('validated role performance outranks fixed model preference without bypassing budget or local fallback',async()=>{
 const {teamFeedback}=await import('../src/free-route-rotation.mjs');
 const {freeModelCaps}=await import('../src/free-model-budget.mjs');
 const now=Math.floor(Date.now()/1000);
 const rows=[
  ...Array.from({length:6},()=>({provider:'cerebras-qwen',kind:'team:planner',outcome:'invalid_proposal',elapsed_ms:300,cost:0,recorded:now})),
  ...Array.from({length:6},()=>({provider:'workers-ai-gemma',kind:'team:planner',outcome:'validated',elapsed_ms:900,cost:0,recorded:now})),
  {provider:'groq-20b',kind:'team:planner',outcome:'daily_quota',elapsed_ms:50,cost:0,recorded:now}
 ];
 const feedback=teamFeedback(async q=>({results:q.includes('director_routes')?rows:[]}), 'fixture');
 const ordered=await feedback.order(routeOrder('small'),'planner',freeModelCaps());
 assert.equal(ordered[0].id,'workers-ai-gemma');
 assert.ok(!ordered.some(r=>r.id==='groq-20b'));
 assert.equal(ordered.at(-1).provider,'local');
});

test('independent route allowlist prevents fallback to the implementer even under quota exhaustion',async()=>{
 const {sql,db}=memoryDb();
 const calls=[];
 try{
  const r=createRotatingInfer({db,keys:{groq:'gsk-fixture',openrouter:'or-fixture'},groqFreeVerified:true,fetcher:async url=>{calls.push(url);return new Response('{}',{status:429});}});
  await assert.rejects(()=>r.infer({agent,messages:msgs,allowedRouteIds:['groq-20b']}),/free_capacity_exhausted/);
  assert.equal(calls.length,1);
  assert.match(calls[0],/groq/);
  await assert.rejects(()=>r.infer({agent,messages:msgs,allowedRouteIds:[]}),/invalid_independent_routes/);
  assert.equal(calls.length,1);
 }finally{sql.close();}
});




