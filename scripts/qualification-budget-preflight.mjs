import {appendFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {readFreeCapacity} from '../src/d1-provider-capacity.mjs';
import {groqFreePlanVerified} from '../src/provider-readiness.mjs';
const env=process.env;
assert.equal(env.GITHUB_REPOSITORY,'bmkamel/bmk-badp');
assert.equal(env.GITHUB_REF,'refs/heads/main');
assert.ok(env.CF_TOKEN&&env.GITHUB_OUTPUT);
const configured=[];
if(env.OPENROUTER_API_KEY)configured.push({id:'openrouter-free',verifiedFree:true});
if(env.GROQ_API_KEY&&groqFreePlanVerified(env.BADP_GROQ_FREE_VERIFIED))configured.push({id:'groq',verifiedFree:true});
if(env.CEREBRAS_API_KEY)configured.push({id:'cerebras',verifiedFree:true});
if(env.CLOUDFLARE_WORKERS_AI_TOKEN)configured.push({id:'workers-ai',verifiedFree:true});
const db={prepare:sql=>({all:async()=>{
 const response=await fetch('https://api.cloudflare.com/client/v4/accounts/bae249433042911808956a8d6f145ba2/d1/database/c52bcd53-f510-4340-9a96-30eef4127345/query',{method:'POST',headers:{authorization:'Bearer '+env.CF_TOKEN,'content-type':'application/json'},body:JSON.stringify({sql}),signal:AbortSignal.timeout(15000)});
 const data=await response.json();
 if(!response.ok||data.success!==true||data.result?.[0]?.success!==true)throw Error('budget_preflight_unavailable');
 return {results:data.result[0].results};
}})};
const capacity=await readFreeCapacity({db,configured,requiredCalls:2,requiredUnits:36096});
const provider=capacity.candidates[0]?.provider;
console.log(JSON.stringify({stage:'quota-preflight',ready:!!provider,candidates:capacity.candidates,qualificationPerformed:false}));
appendFileSync(env.GITHUB_OUTPUT,'ready='+Boolean(provider)+'\nprovider='+(provider??'')+'\n');
if(!provider){
 if(env.GITHUB_STEP_SUMMARY)appendFileSync(env.GITHUB_STEP_SUMMARY,'Qualification deferred: insufficient shared daily quota or no verified free provider. No agent or model call was made. This is not a qualification pass.\n');
 process.exitCode=1;
}
