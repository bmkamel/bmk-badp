import test from 'node:test';
import assert from 'node:assert/strict';
import {createExtraFreeTransport,extraFreeProviders} from '../src/extra-free-transports.mjs';
import {freeRoutes,routeOrder,classifyRouteError} from '../src/free-route-rotation.mjs';
import {verifiedFreeLimits} from '../src/free-model-budget.mjs';
import {freeCapacityProviders} from '../src/provider-capacity.mjs';

const admission={reserve:async()=>({allowed:true})};
const okFetch=async()=>({ok:true,status:200,text:async()=>JSON.stringify({choices:[{finish_reason:'stop',message:{content:'{"ok":true}'}}],usage:{total_tokens:3}})});
const messages=[{role:'system',content:'s'},{role:'user',content:'u'}];

test('extra free routes are admitted, classified and end before local',()=>{
 for(const provider of Object.keys(extraFreeProviders)){
  assert.ok(verifiedFreeLimits.some(l=>l.provider===provider),provider+' budget');
  assert.ok(freeCapacityProviders.includes(provider),provider+' capacity');
  assert.equal(classifyRouteError(provider+'_quota_denied'),'quota');
  assert.equal(classifyRouteError(provider+'_rate_limit'),'rate');
  assert.equal(classifyRouteError(provider+'_unavailable'),'outage');
 }
 assert.equal(routeOrder('large').at(-1).id,'local-qwen-7b');
 assert.equal(freeRoutes.find(r=>r.id==='gemini-flash').publicOnly,true);
});

test('key-gated routes refuse missing keys and unknown models',()=>{
 assert.throws(()=>createExtraFreeTransport({provider:'zai',model:'glm-4.7-flash',admission}),/zai_not_authorized/);
 assert.throws(()=>createExtraFreeTransport({provider:'nvidia',apiKey:'k',model:'paid-model',admission}),/nvidia_not_authorized/);
});

test('keyless OVH route calls without authorization header',async()=>{
 let seen;
 const call=createExtraFreeTransport({provider:'ovh',model:'gpt-oss-120b',admission,fetcher:async(url,opts)=>{seen={url,opts};return okFetch();}});
 assert.equal(await call({messages,jsonOutput:true}),'{"ok":true}');
 assert.equal(seen.opts.headers.authorization,undefined);
});

test('quota denial and 402 never become a paid path',async()=>{
 const denied=createExtraFreeTransport({provider:'cohere',apiKey:'k',model:'command-a-03-2025',admission:{reserve:async()=>({allowed:false})},fetcher:okFetch});
 await assert.rejects(denied({messages}),/cohere_quota_denied/);
 const trial=createExtraFreeTransport({provider:'deepinfra',apiKey:'k',model:'meta-llama/Llama-3.3-70B-Instruct',admission,fetcher:async()=>({ok:false,status:402,text:async()=>''})});
 await assert.rejects(trial({messages}),/deepinfra_quota_denied/);
});
