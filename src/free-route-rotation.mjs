import {rankRoutes} from '../preview/route-ranking.mjs';
import {createGroqTransport} from './groq-transport.mjs';
import {createOpenRouterFreeTransport} from './openrouter-free.mjs';
import {createCerebrasTransport} from './cerebras-transport.mjs';
import {createWorkersAiTransport} from './workers-ai-transport.mjs';
import {createSambaNovaTransport} from './sambanova-transport.mjs';
import {createExtraFreeTransport,extraFreeProviders} from './extra-free-transports.mjs';
import {d1ModelBudget} from './free-model-budget.mjs';

// Rotation ACROSS distinct free providers and models, never across several
// accounts or keys for the same provider (blueprint section 8: "Never rotate
// backup keys to evade limits"). Each provider gets exactly one key. When a
// route hits its quota or rate limit it cools down and the next eligible free
// route is tried; the final route is a local open-weight model on the runner,
// which has no quota. If nothing is eligible the work is deferred, never paid.
export const freeRoutes=Object.freeze([
 {id:'cerebras-120b',provider:'cerebras',model:'gpt-oss-120b',tier:'large',location:'cloud'},
 {id:'cerebras-qwen',provider:'cerebras',model:'qwen-3.8-27b',tier:'small',location:'cloud'},
 {id:'groq-120b',provider:'groq',model:'openai/gpt-oss-120b',tier:'large',location:'cloud'},
 {id:'groq-20b',provider:'groq',model:'openai/gpt-oss-20b',tier:'small',location:'cloud'},
 {id:'workers-ai-gemma',provider:'workers-ai',model:'@cf/google/gemma-4-26b-a4b-it',tier:'any',location:'cloud'},
 {id:'sambanova-120b',provider:'sambanova',model:'gpt-oss-120b',tier:'large',location:'cloud'},
 {id:'openrouter-free',provider:'openrouter-free',model:'openrouter/free',tier:'any',location:'cloud'},
 {id:'zai-glm-flash',provider:'zai',model:'glm-4.7-flash',tier:'any',location:'cloud'},
 {id:'zai-glm-45-flash',provider:'zai',model:'glm-4.5-flash',tier:'any',location:'cloud'},
 {id:'gemini-flash',provider:'gemini',model:'gemini-2.5-flash',tier:'any',location:'cloud',publicOnly:true},
 {id:'gemini-flash-lite',provider:'gemini',model:'gemini-2.5-flash-lite',tier:'any',location:'cloud',publicOnly:true},
 {id:'nvidia-llama-70b',provider:'nvidia',model:'meta/llama-3.3-70b-instruct',tier:'large',location:'cloud'},
 {id:'deepinfra-llama-70b',provider:'deepinfra',model:'meta-llama/Llama-3.3-70B-Instruct',tier:'large',location:'cloud'},
 {id:'cohere-command-a',provider:'cohere',model:'command-a-03-2025',tier:'any',location:'cloud'},
 {id:'ovh-gpt-oss-120b',provider:'ovh',model:'gpt-oss-120b',tier:'large',location:'cloud',keyless:true},
 {id:'llm7-gpt-oss-20b',provider:'llm7',model:'gpt-oss:20b',tier:'small',location:'cloud',keyless:true},
 {id:'pollinations-fast',provider:'pollinations',model:'openai-fast',tier:'small',location:'cloud',keyless:true},
 {id:'local-qwen-7b',provider:'local',model:'qwen-coder-7b-pinned',tier:'any',location:'runner'},
].map(Object.freeze));

const preference=Object.freeze({
 large:Object.freeze(['cerebras-120b','groq-120b','groq-20b','cerebras-qwen','workers-ai-gemma','sambanova-120b','zai-glm-flash','zai-glm-45-flash','gemini-flash','gemini-flash-lite','nvidia-llama-70b','deepinfra-llama-70b','cohere-command-a','openrouter-free','ovh-gpt-oss-120b','llm7-gpt-oss-20b','pollinations-fast','local-qwen-7b']),
 small:Object.freeze(['cerebras-qwen','groq-20b','groq-120b','cerebras-120b','workers-ai-gemma','sambanova-120b','zai-glm-flash','zai-glm-45-flash','gemini-flash','gemini-flash-lite','cohere-command-a','nvidia-llama-70b','deepinfra-llama-70b','openrouter-free','llm7-gpt-oss-20b','pollinations-fast','ovh-gpt-oss-120b','local-qwen-7b']),
});
export const routeOrder=tier=>{
 if(!Object.hasOwn(preference,tier))throw Error('invalid_route_tier');
 return preference[tier].map(id=>freeRoutes.find(r=>r.id===id));
};

// Error classes decide rotation. Anything not listed is a security, cost or
// contract failure and stops the request instead of trying another route.
// A rejected key on Cerebras or Workers AI (401/403) rests that route until the
// next UTC day, like a spent quota, so the remaining free routes still answer.
const quotaErrors=/^(cloud_quota_denied|groq_quota_denied|cerebras_quota_denied|workers_ai_quota_denied|sambanova_quota_denied|cerebras_not_authorized|workers_ai_not_authorized|sambanova_not_authorized|zai_quota_denied|zai_not_authorized|ovh_quota_denied|ovh_not_authorized|llm7_quota_denied|llm7_not_authorized|pollinations_quota_denied|pollinations_not_authorized|deepinfra_quota_denied|deepinfra_not_authorized|cohere_quota_denied|cohere_not_authorized|nvidia_quota_denied|nvidia_not_authorized|gemini_quota_denied|gemini_not_authorized)$/u;
const authErrors=/^cloud_auth_rejected$/u;
const rateErrors=/^(cloud_rate_limited|groq_rate_limit|cerebras_rate_limit|workers_ai_rate_limit|sambanova_rate_limit|zai_rate_limit|ovh_rate_limit|llm7_rate_limit|pollinations_rate_limit|deepinfra_rate_limit|cohere_rate_limit|nvidia_rate_limit|gemini_rate_limit)$/u;
const outageErrors=/^(cloud_upstream_unavailable|groq_unavailable|cerebras_unavailable|workers_ai_unavailable|invalid_cerebras_response|cerebras_response_limit|invalid_workers_ai_response|workers_ai_response_limit|sambanova_unavailable|invalid_sambanova_response|sambanova_response_limit|zai_unavailable|invalid_zai_response|zai_response_limit|ovh_unavailable|invalid_ovh_response|ovh_response_limit|llm7_unavailable|invalid_llm7_response|llm7_response_limit|pollinations_unavailable|invalid_pollinations_response|pollinations_response_limit|deepinfra_unavailable|invalid_deepinfra_response|deepinfra_response_limit|cohere_unavailable|invalid_cohere_response|cohere_response_limit|nvidia_unavailable|invalid_nvidia_response|nvidia_response_limit|gemini_unavailable|invalid_gemini_response|gemini_response_limit|local_model_unavailable|local_model_timeout)$/u;
export const cooldowns=Object.freeze({rateMs:60000,outageMs:120000});
const nextUtcDay=now=>(Math.floor(now/86400000)+1)*86400000;

export function classifyRouteError(message){
 if(quotaErrors.test(message))return 'quota';
 if(authErrors.test(message))return 'auth';
 if(rateErrors.test(message))return 'rate';
 if(outageErrors.test(message))return 'outage';
 return 'fatal';
}

// Loopback llama.cpp server started by the workflow from a pinned, digest-checked
// GGUF. No key, no admission needed, and no request leaves the runner.
export function createLocalTransport({port=18739,alias='qwen-coder-7b-pinned',fetcher=fetch,timeoutMs=420000}={}){
 if(!Number.isSafeInteger(port)||port<1024||port>65535)throw Error('invalid_local_port');
 return async ({messages})=>{
  let r;
  try{
   r=await fetcher('http://127.0.0.1:'+port+'/v1/chat/completions',{method:'POST',redirect:'error',signal:AbortSignal.timeout(timeoutMs),
    headers:{'content-type':'application/json'},body:JSON.stringify({model:alias,messages,temperature:0,max_tokens:1024,stream:false,response_format:{type:'json_object'}})});
  }catch(error){throw Error(error?.name==='TimeoutError'?'local_model_timeout':'local_model_unavailable');}
  if(!r.ok)throw Error('local_model_unavailable');
  const text=await r.text();
  if(Buffer.byteLength(text)>200000)throw Error('local_model_response_limit');
  const data=JSON.parse(text);
  const content=data.choices?.[0]?.message?.content;
  if(typeof content!=='string'||!['stop','length'].includes(data.choices[0].finish_reason))throw Error('invalid_local_model_output');
  return content;
 };
}

// Critical stages (implement/review) must not die behind exhausted keyed
// cloud routes: keyless routes and the local model move up right after the
// first few cloud routes, so a verified candidate can still be reviewed and
// published tonight without any paid route.
// Review rescue: keyless/local routes (no shared daily budget with
// implement) move up right after two keyed routes, so review can still
// run when keyed routes are exhausted -- the exact #177 failure -- without
// burning the tiny keyless caps or seating the weakest model as reviewer
// on every cycle. Independence is unchanged: allowedRouteIds filtering
// happens before ordering.
export function orderForReview(routes){
 const head=routes.slice(0,2);
 const rest=routes.slice(2);
 const rescue=rest.filter(r=>r.keyless||r.provider==='local');
 return [...head,...rescue,...rest.filter(r=>!rescue.includes(r))];
}
export function orderForCritical(routes){
 const head=routes.slice(0,3);
 const rest=routes.slice(3);
 const rescue=rest.filter(r=>r.keyless||r.provider==='local');
 return [...head,...rescue,...rest.filter(r=>!rescue.includes(r))];
}
export function createRotatingInfer({db,keys={},groqFreeVerified=false,localPort=null,fraction,fetcher=fetch,now=()=>Date.now(),feedback,onAttempt}={}){
 for(const value of Object.values(keys))if(value!==undefined&&typeof value!=='string')throw Error('one_key_per_provider');
 const admission0=d1ModelBudget(db,{fraction,now}); const admission=admission0;
 const present=v=>typeof v==='string'&&v.trim().length>0;
 const blockedUntil=new Map();
 const local=Number.isSafeInteger(localPort)?createLocalTransport({port:localPort,fetcher}):null;
 const build=(route,priority='standard')=>{const admission={caps:admission0.caps,reserve:async args=>{const permit=await admission0.reserve({...args,priority});if(permit.allowed)route.reservedTokens=permit.tokens;return permit;}};
  if(route.provider==='groq')return groqFreeVerified===true&&present(keys.groq)?
   createGroqTransport({apiKey:keys.groq,model:route.model,admission,freePlanVerified:true,publicSourceApproved:true,fetcher,onUsage:u=>route.usage=u}):null;
  if(route.provider==='openrouter-free')return present(keys.openrouter)?
   createOpenRouterFreeTransport({apiKey:keys.openrouter,admission,publicSourceApproved:true,fetcher,onUsage:u=>route.usage=u}):null;
  if(route.provider==='cerebras')return present(keys.cerebras)?
   createCerebrasTransport({apiKey:keys.cerebras,model:route.model,admission,fetcher,onUsage:u=>route.usage=u}):null;
  if(route.provider==='sambanova')return present(keys.sambanova)?
   createSambaNovaTransport({apiKey:keys.sambanova,model:route.model,admission,fetcher,onUsage:u=>route.usage=u}):null;
  if(route.provider==='workers-ai')return present(keys.workersAi)?
   createWorkersAiTransport({apiToken:keys.workersAi,model:route.model,admission,fetcher,onUsage:u=>route.usage=u}):null;
  if(Object.hasOwn(extraFreeProviders,route.provider))return route.keyless||present(keys[route.provider])?
   createExtraFreeTransport({provider:route.provider,apiKey:keys[route.provider],model:route.model,admission,fetcher,onUsage:u=>route.usage=u}):null;
  if(route.provider==='local')return local;
  return null;
 };
 const status=()=>Object.fromEntries(freeRoutes.map(r=>[r.id,(blockedUntil.get(r.id)??0)>now()?'cooling':'ready']));
 const infer=async ({agent,messages,schema,allowedRouteIds,publicPrompt=false,priority='standard'})=>{
  let last=Error('free_capacity_exhausted');
  const known=routeOrder(agent.tier??'large');
  if(allowedRouteIds!==undefined&&(!Array.isArray(allowedRouteIds)||!allowedRouteIds.length||new Set(allowedRouteIds).size!==allowedRouteIds.length||allowedRouteIds.some(id=>!known.some(r=>r.id===id))))throw Error('invalid_independent_routes');
  const eligible=known.filter(r=>!r.publicOnly||publicPrompt===true);
  const routes=allowedRouteIds===undefined?eligible:eligible.filter(r=>allowedRouteIds.includes(r.id));
  // A configured route may be excluded by cooldown or persisted budget history.
  // That is temporary capacity exhaustion, not missing configuration.
  const configured=routes.some(route=>!!build({...route}));
  const ranked=feedback?await feedback.order(routes,agent.id,admission.caps):routes;
  const ordered=priority==='review'?orderForReview(ranked):(priority==='critical'||priority==='implement')?orderForCritical(ranked):ranked;
  for(const route of ordered){
   if(!routes.some(r=>r.id===route.id))continue;
   if((blockedUntil.get(route.id)??0)>now())continue;
   const holder={...route};
   const call=build(holder,priority);
   if(!call)continue;
   const start=now();
   try{
    const content=await call({messages,jsonOutput:true});
    await admission0.reconcile?.({providerId:route.provider,model:route.model,reservedTokens:holder.reservedTokens,usage:holder.usage});
    const elapsed=now()-start;
    const result={content,provider:route.provider,model:route.model,route:route.id};
    if(schema){
     // Transport success is not task accuracy. Record only the validated verdict.
     let reported=false;
     result.reportValidation=async passed=>{
      if(reported||typeof passed!=='boolean')return;
      reported=true;
      const outcome=passed?'validated':'invalid_proposal';
      await feedback?.record(route.id,agent.id,outcome,elapsed,holder.usage?.cost);
      onAttempt?.({agent:agent.id,route:route.id,outcome,usage:holder.usage??null});
     };
    }else{
     await feedback?.record(route.id,agent.id,'accepted',elapsed,holder.usage?.cost);
     onAttempt?.({agent:agent.id,route:route.id,outcome:'accepted',usage:holder.usage??null});
    }
    return result;
   }catch(error){
    await admission0.reconcile?.({providerId:route.provider,model:route.model,reservedTokens:holder.reservedTokens,usage:holder.usage});
    const kind=classifyRouteError(error.message);
    onAttempt?.({agent:agent.id,route:route.id,outcome:kind,error:error.message});
    await feedback?.record(route.id,agent.id,kind==='rate'?'rate_limited':kind==='quota'?'daily_quota':kind==='auth'?'auth_rejected':kind,now()-start,holder.usage?.cost);
    if(kind==='fatal')throw error;
    const t=now();
    blockedUntil.set(route.id,kind==='quota'||kind==='auth'?nextUtcDay(t):t+(kind==='rate'?cooldowns.rateMs:cooldowns.outageMs));
    last=error;
   }
  }
  // Defer: the caller queues the work for the next window. There is no paid path.
  throw Error(configured?'free_capacity_exhausted':'free_route_unconfigured',{cause:last});
 };
 return Object.freeze({infer,status});
}

// Keep budgets and telemetry separate. Rank admitted cloud models by observed role-specific performance, retaining the local fallback and the mandatory atomic D1 reservation.
export function teamFeedback(statement,run){
 return {
  async order(routes,agent,caps){
   const kind='team:'+agent;
   const [past,spent]=await Promise.all([
    statement("SELECT provider,kind,outcome,elapsed_ms,cost,recorded FROM director_routes WHERE kind LIKE 'team:%' AND recorded>unixepoch()-604800 ORDER BY id DESC LIMIT 200"),
    statement('SELECT * FROM ai_model_daily_budget WHERE day=CAST(unixepoch()/86400 AS INTEGER)')
   ]);
   const limits={},budgets=[];
   for(const r of routes){
    const cap=caps.find(c=>c.model===r.model&&c.provider===r.provider);
    if(!cap)continue;
    limits[r.id]=cap.requests;
    const row=spent.results.find(c=>c.model===r.model&&c.provider===r.provider);
    if(row)budgets.push({provider:r.id,requests:Math.max(row.requests,cap.requests*row.tokens/cap.tokens)});
   }
   const ranked=rankRoutes(routes.filter(r=>r.provider!=='local').map(r=>[r.id,r]),
    {kind,budgets,caps:limits,history:past.results}).map(([,r])=>r);
   // The requested tier defines the initial tie order, not a permanent preference.
   return [...ranked,...routes.filter(r=>r.provider==='local')];
  },
  async record(id,agent,outcome,elapsed,cost){
   if(id==='local-qwen-7b')return;
   await statement('INSERT INTO director_routes(run_id,provider,kind,outcome,elapsed_ms,cost) VALUES (?,?,?,?,?,?)',
    run,id,'team:'+agent,outcome,elapsed,Number.isFinite(cost)?cost:null);
  }
 };
}




