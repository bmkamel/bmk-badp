import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorkersAiTransport,workersAiAccountId} from '../src/workers-ai-transport.mjs';
import {createRotatingInfer,classifyRouteError} from '../src/free-route-rotation.mjs';
import {freeModelCaps,verifiedFreeLimits} from '../src/free-model-budget.mjs';

const token='fixture-workers-ai-token-not-real';
const open={reserve:async()=>({allowed:true})};
const messages=[{role:'system',content:'Return JSON.'},{role:'user',content:'{"task":"x"}'}];
const ok=content=>new Response(JSON.stringify({choices:[{finish_reason:'stop',message:{content}}],usage:{prompt_tokens:3,completion_tokens:2}}),{status:200});

test('Workers AI uses the REST chat endpoint with the token only in the authorization header',async()=>{
 let seen;
 const send=createWorkersAiTransport({apiToken:token,admission:open,fetcher:async(url,init)=>{seen={url,init,body:JSON.parse(init.body)};return ok('{"a":1}');}});
 assert.equal(await send({messages,jsonOutput:true}),'{"a":1}');
 assert.equal(seen.url,'https://api.cloudflare.com/client/v4/accounts/'+workersAiAccountId+'/ai/v1/chat/completions');
 assert.equal(seen.init.headers.authorization,'Bearer '+token);
 assert.ok(!seen.init.body.includes(token),'the token never travels in the body');
 assert.equal(seen.body.model,'@cf/google/gemma-4-26b-a4b-it');
 assert.deepEqual(seen.body.response_format,{type:'json_object'});
 assert.deepEqual(seen.body.options,{rejectIfBusy:true});
 assert.equal(seen.body.chat_template_kwargs.enable_thinking,false);
 assert.equal(seen.body.max_tokens,2048);assert.equal(seen.body.stream,false);
 assert.throws(()=>createWorkersAiTransport({apiToken:token,model:'@cf/moonshotai/kimi-k2.7-code',admission:open}),/workers_ai_not_authorized/);
 assert.throws(()=>createWorkersAiTransport({apiToken:'',admission:open}),/workers_ai_not_authorized/);
 assert.throws(()=>createWorkersAiTransport({apiToken:token,accountId:'../x',admission:open}),/workers_ai_not_authorized/);
});

test('busy, daily allocation and outages map to rotation classes; errors never contain the token',async()=>{
 const call=(status,body='{}')=>createWorkersAiTransport({apiToken:token,admission:open,fetcher:async()=>new Response(body,{status})})({messages});
 const cases=[[429,'{"errors":[{"code":3040,"message":"Capacity temporarily exceeded"}]}','workers_ai_rate_limit'],
  [429,'{"errors":[{"code":4006,"message":"you have used up your daily free allocation of 10,000 neurons"}]}','workers_ai_quota_denied'],
  [403,'{"errors":[{"code":4006,"message":"daily free allocation"}]}','workers_ai_quota_denied'],
  [401,'{}','workers_ai_not_authorized'],[503,'{}','workers_ai_unavailable']];
 for(const [status,body,code] of cases){
  const error=await call(status,body).then(()=>null,e=>e);
  assert.equal(error.message,code);assert.ok(!String(error.stack).includes(token));
 }
 assert.equal(classifyRouteError('workers_ai_quota_denied'),'quota');
 assert.equal(classifyRouteError('workers_ai_rate_limit'),'rate');
 assert.equal(classifyRouteError('workers_ai_unavailable'),'outage');
 assert.equal(classifyRouteError('workers_ai_not_authorized'),'quota');
 assert.equal(classifyRouteError('invalid_workers_ai_response'),'outage');
 assert.equal(classifyRouteError('possible_secret'),'fatal','security failures still stop');
 const denied=createWorkersAiTransport({apiToken:token,admission:{reserve:async()=>({allowed:false})},fetcher:async()=>assert.fail('no request without admission')});
 await assert.rejects(denied({messages}),/workers_ai_quota_denied/);
 const leak=createWorkersAiTransport({apiToken:token,admission:open,fetcher:async()=>assert.fail('secrets never leave')});
 await assert.rejects(leak({messages:[messages[0],{role:'user',content:'ghp_'+'a'.repeat(24)}]}),/possible_secret/);
});

test('the daily cap stays inside the free 10,000 Neurons even at the maximum fraction',()=>{
 const limit=verifiedFreeLimits.find(l=>l.provider==='workers-ai');
 const outputNeuronsPerToken=27273/1e6;
 assert.ok(limit.tokensPerDay*outputNeuronsPerToken<10000,'all-output worst case under the free allocation');
 const cap=freeModelCaps(0.8).find(c=>c.provider==='workers-ai');
 assert.ok(cap.tokens*outputNeuronsPerToken<10000);
 assert.equal(freeModelCaps(0.25).find(c=>c.provider==='workers-ai').tokens,75000);
});

test('Workers AI takes over when Cerebras and Groq are exhausted, before OpenRouter',async()=>{
 const db={prepare:()=>({bind:()=>({run:async()=>({meta:{changes:1}})})})};
 const calls=[];
 const fetcher=async url=>{
  const p=url.includes('cerebras')?'cerebras':url.includes('groq')?'groq':url.includes('cloudflare')?'workers-ai':'other';calls.push(p);
  if(p==='workers-ai')return ok('{"ok":true}');
  return new Response('{}',{status:p==='cerebras'?402:429});
 };
 const {infer}=createRotatingInfer({db,keys:{cerebras:'fixture-c',groq:'fixture-g',workersAi:token,openrouter:'fixture-o'},groqFreeVerified:true,fetcher});
 const reply=await infer({agent:{id:'planner',tier:'small'},messages});
 assert.equal(reply.route,'workers-ai-gemma');
 assert.ok(!calls.includes('other'),'OpenRouter is not reached while Workers AI answers');
});

test('a rejected Workers AI token falls through to the next free route instead of stopping the run',async()=>{
 const db={prepare:()=>({bind:()=>({run:async()=>({meta:{changes:1}})})})};
 const fetcher=async url=>{const host=new URL(url).hostname;return host==='api.cloudflare.com'?new Response('{}',{status:403}):(['api.llm7.io','text.pollinations.ai','oai.endpoints.kepler.ai.cloud.ovh.net'].includes(host))?new Response('{}',{status:429}):ok('{"ok":true}');};
 const {infer}=createRotatingInfer({db,keys:{workersAi:token},localPort:18739,fetcher});
 const reply=await infer({agent:{id:'planner',tier:'small'},messages});
 assert.equal(reply.route,'local-qwen-7b');
});

