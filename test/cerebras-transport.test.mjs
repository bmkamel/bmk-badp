import test from 'node:test';
import assert from 'node:assert/strict';
import {createCerebrasTransport} from '../src/cerebras-transport.mjs';
import {createRotatingInfer} from '../src/free-route-rotation.mjs';
import {freeModelCaps} from '../src/free-model-budget.mjs';

const key='fixture-cerebras-key-not-real';
const open={reserve:async()=>({allowed:true})};
const messages=[{role:'system',content:'Return JSON.'},{role:'user',content:'{"task":"x"}'}];
const ok=content=>new Response(JSON.stringify({choices:[{finish_reason:'stop',message:{content}}],usage:{prompt_tokens:3,completion_tokens:2}}),{status:200});

test('Cerebras requests are bounded, JSON-mode, and send the key only in the authorization header',async()=>{
 let seen;
 const send=createCerebrasTransport({apiKey:key,admission:open,fetcher:async(url,init)=>{seen={url,init,body:JSON.parse(init.body)};return ok('{"a":1}');}});
 assert.equal(await send({messages,jsonOutput:true}),'{"a":1}');
 assert.equal(seen.url,'https://api.cerebras.ai/v1/chat/completions');
 assert.equal(seen.init.headers.authorization,'Bearer '+key);
 assert.ok(!seen.init.body.includes(key),'the key never travels in the body');
 assert.equal(seen.body.model,'gpt-oss-120b');
 assert.deepEqual(seen.body.response_format,{type:'json_object'});
 assert.equal(seen.body.max_completion_tokens,2048);
 assert.equal(seen.body.stream,false);
 assert.throws(()=>createCerebrasTransport({apiKey:key,model:'paid-model',admission:open}),/cerebras_not_authorized/);
 assert.throws(()=>createCerebrasTransport({apiKey:'',admission:open}),/cerebras_not_authorized/);
});

test('limits, spent credit and outages map to rotation classes; errors never contain the key',async()=>{
 const call=status=>createCerebrasTransport({apiKey:key,admission:open,fetcher:async()=>new Response('{}',{status})})({messages});
 for(const [status,code] of [[429,'cerebras_rate_limit'],[402,'cerebras_quota_denied'],[401,'cerebras_not_authorized'],[503,'cerebras_unavailable']]){
  const error=await call(status).then(()=>null,e=>e);
  assert.equal(error.message,code);assert.ok(!String(error.stack).includes(key));
 }
 const denied=createCerebrasTransport({apiKey:key,admission:{reserve:async()=>({allowed:false})},fetcher:async()=>assert.fail('no request without admission')});
 await assert.rejects(denied({messages}),/cerebras_quota_denied/);
 const leak=createCerebrasTransport({apiKey:key,admission:open,fetcher:async()=>assert.fail('secrets never leave')});
 await assert.rejects(leak({messages:[messages[0],{role:'user',content:'csk-'+'a'.repeat(24)}]}),/possible_secret/);
});

test('Cerebras leads rotation, and a spent Cerebras quota fails over to Groq automatically',async()=>{
 const rows=new Map();
 const db={prepare:()=>({bind:(...a)=>({run:async()=>{const k=a.slice(0,2).join('|');const n=(rows.get(k)??0)+1;rows.set(k,n);return {meta:{changes:1}};}})})};
 const calls=[];
 const fetcher=async url=>{calls.push(url.includes('cerebras')?'cerebras':'groq');
  if(url.includes('cerebras'))return new Response('{}',{status:402});
  return ok('{"ok":true}');};
 const {infer}=createRotatingInfer({db,keys:{cerebras:key,groq:'fixture-groq'},groqFreeVerified:true,fetcher});
 const reply=await infer({agent:{id:'planner',tier:'large'},messages});
 assert.equal(reply.route,'groq-120b');
 assert.deepEqual(calls,['cerebras','groq']);
 const again=await infer({agent:{id:'planner',tier:'large'},messages});
 assert.equal(again.route,'groq-120b');
 assert.deepEqual(calls,['cerebras','groq','groq'],'Cerebras waits for the next UTC day after a quota error');
 const caps=freeModelCaps(0.25).filter(c=>c.provider==='cerebras');
 assert.equal(caps.length,2);assert.ok(caps.every(c=>c.tokens===250000),'a quarter of the verified 1M tokens/day');
});
