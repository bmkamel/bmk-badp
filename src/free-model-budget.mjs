// Per-model zero-cost admission. Each cap is a governed fraction of a free-plan
// limit that an operator verified on a recorded date. The fraction can lower a
// cap but never raise it above the verified limit, and unknown models are denied.
export const verifiedFreeLimits=Object.freeze([
 // Groq Free plan, https://console.groq.com/docs/rate-limits, checked 2026-12-14.
 {provider:'groq',model:'openai/gpt-oss-120b',requestsPerDay:1000,tokensPerDay:200000,tokensPerMinute:8000,verified:'2026-12-14',source:'https://console.groq.com/docs/rate-limits'},
 {provider:'groq',model:'openai/gpt-oss-20b',requestsPerDay:1000,tokensPerDay:200000,tokensPerMinute:8000,verified:'2026-12-14',source:'https://console.groq.com/docs/rate-limits'},
 // OpenRouter free variants without purchased credits, https://openrouter.ai/docs/api/reference/limits, checked 2026-12-14.
 // No token ceiling is published; the request ceiling is the binding constraint.
 {provider:'openrouter-free',model:'openrouter/free',requestsPerDay:50,tokensPerDay:null,tokensPerMinute:null,verified:'2026-12-14',source:'https://openrouter.ai/docs/api/reference/limits'},
 // Cerebras free trial ($5 credit, 30 days, card required — expiry risk: this
 // route dies when the trial ends and must never be a production dependency), https://inference-docs.cerebras.ai/support/rate-limits, checked 2026-12-14.
 // gpt-oss-120b: 5 RPM, 1M tokens/day. No request-per-day figure is published, so
 // 5 RPM x 60 x 8 working hours bounds it. qwen-3.8-27b publishes no daily token
 // cap; BADP applies the same 1M/day as its own ceiling to conserve trial credit.
 {provider:'cerebras',model:'gpt-oss-120b',requestsPerDay:2400,tokensPerDay:1000000,tokensPerMinute:30000,verified:'2026-12-14',source:'https://inference-docs.cerebras.ai/support/rate-limits'},
 {provider:'cerebras',model:'qwen-3.8-27b',requestsPerDay:2400,tokensPerDay:1000000,tokensPerMinute:30000,verified:'2026-12-14',source:'https://inference-docs.cerebras.ai/support/rate-limits'},
 // Cloudflare Workers AI, https://developers.cloudflare.com/workers-ai/platform/pricing/, checked 2026-12-14.
 // The free allocation is 10,000 Neurons/day; gemma-4-26b-a4b-it costs 9,091 Neurons per
 // M input and 27,273 per M output tokens. 300K tokens/day is at most 8,182 Neurons
 // even if every token were output, so even the maximum fraction stays inside the
 // free allocation and nothing can be billed on Workers Paid. No request ceiling is
 // published; 300/day bounds it.
 {provider:'workers-ai',model:'@cf/google/gemma-4-26b-a4b-it',requestsPerDay:300,tokensPerDay:300000,tokensPerMinute:30000,verified:'2026-12-14',source:'https://developers.cloudflare.com/workers-ai/platform/pricing/'},
 // SambaNova Cloud free tier (no payment method linked), checked 2026-12-15:
 // 20 RPM, 20 requests/day, 200K tokens/day per model. No tokens-per-minute
 // figure is published; 10K/request bounds a day of 20 requests to the cap.
 {provider:'sambanova',model:'gpt-oss-120b',requestsPerDay:20,tokensPerDay:200000,tokensPerMinute:10000,verified:'2026-12-15',source:'https://docs.sambanova.ai/docs/en/models/rate-limits'},
 // Z.ai GLM Flash: permanently $0, limits unpublished (dynamic concurrency,
 // ~1 concurrent, ~1000 req/day reported), checked 2026-12-15. Caps are
 // deliberately half the reported figure.
 {provider:'zai',model:'glm-4.7-flash',requestsPerDay:500,tokensPerDay:1000000,tokensPerMinute:30000,verified:'2026-12-15',source:'https://docs.z.ai/guides/overview/pricing'},
 {provider:'zai',model:'glm-4.5-flash',requestsPerDay:500,tokensPerDay:1000000,tokensPerMinute:30000,verified:'2026-12-15',source:'https://docs.z.ai/guides/overview/pricing'},
 // OVHcloud AI Endpoints keyless anonymous: 2 req/min per IP per model,
 // checked 2026-12-15. Runner IPs are shared; 120/day is the admission bound.
 {provider:'ovh',model:'gpt-oss-120b',requestsPerDay:120,tokensPerDay:500000,tokensPerMinute:16000,verified:'2026-12-15',source:'https://www.ovhcloud.com/en/public-cloud/ai-endpoints/'},
 // LLM7 keyless gateway: limits unpublished/unstable, ~100K tokens/day
 // reported for token tier, checked 2026-12-15. Emergency route only.
 {provider:'llm7',model:'gpt-oss:20b',requestsPerDay:100,tokensPerDay:100000,tokensPerMinute:8000,verified:'2026-12-15',source:'https://llm7.io'},
 // Pollinations classic keyless: 100 text replies/day per IP, 45s spacing,
 // legacy tier, checked 2026-12-15. Emergency route only.
 {provider:'pollinations',model:'openai-fast',requestsPerDay:100,tokensPerDay:150000,tokensPerMinute:8000,verified:'2026-12-15',source:'https://pollinations.ai'},
 // DeepInfra $5 signup trial (no card, expiry risk like Cerebras), checked
 // 2026-12-15. Caps conserve the trial credit; route dies when it ends.
 {provider:'deepinfra',model:'meta-llama/Llama-3.3-70B-Instruct',requestsPerDay:200,tokensPerDay:1000000,tokensPerMinute:30000,verified:'2026-12-15',source:'https://deepinfra.com/pricing'},
 // Cohere trial key: 1,000 calls/month, 20 RPM chat, evaluation licence
 // only, checked 2026-12-15. 33/day bounds a month inside the cap.
 {provider:'cohere',model:'command-a-03-2025',requestsPerDay:33,tokensPerDay:500000,tokensPerMinute:30000,verified:'2026-12-15',source:'https://docs.cohere.com/docs/rate-limits'},
 // NVIDIA NIM free developer endpoints: ~40 RPM, prototyping/research/
 // testing licence only, limits otherwise unpublished, checked 2026-12-15.
 {provider:'nvidia',model:'meta/llama-3.3-70b-instruct',requestsPerDay:500,tokensPerDay:1000000,tokensPerMinute:30000,verified:'2026-12-15',source:'https://build.nvidia.com'},
 // Gemini free tier: limits unpublished/per-project (Flash ~250 req/day
 // reported), free-tier data trains Google products, checked 2026-12-15.
 // Public prompts only; enforced in rotation via publicOnly.
 {provider:'gemini',model:'gemini-2.5-flash',requestsPerDay:250,tokensPerDay:1000000,tokensPerMinute:250000,verified:'2026-12-15',source:'https://ai.google.dev/gemini-api/docs/rate-limits'},
 {provider:'gemini',model:'gemini-2.5-flash-lite',requestsPerDay:500,tokensPerDay:1000000,tokensPerMinute:250000,verified:'2026-12-15',source:'https://ai.google.dev/gemini-api/docs/rate-limits'},
].map(Object.freeze));

export const defaultFreeTierFraction=0.25;
const maximumFraction=0.8;
const maximumCompletion=2048;
export const freeModelBudgetSchema='CREATE TABLE IF NOT EXISTS ai_model_daily_budget (provider TEXT NOT NULL, model TEXT NOT NULL, day INTEGER NOT NULL, requests INTEGER NOT NULL, tokens INTEGER NOT NULL, PRIMARY KEY(provider,model,day))';

// Accept only a plain decimal string from trusted configuration; anything else uses the default.
export function freeTierFraction(value){
 if(value===undefined||value===null||value==='')return defaultFreeTierFraction;
 if(typeof value!=='string'||!/^0?\.[0-9]{1,3}$/u.test(value.trim()))throw Error('invalid_free_tier_fraction');
 const fraction=Number(value.trim());
 if(!(fraction>0&&fraction<=maximumFraction))throw Error('invalid_free_tier_fraction');
 return fraction;
}

export function freeModelCaps(fraction=defaultFreeTierFraction){
 if(typeof fraction!=='number'||!(fraction>0&&fraction<=maximumFraction))throw Error('invalid_free_tier_fraction');
 return Object.freeze(verifiedFreeLimits.map(limit=>Object.freeze({
  provider:limit.provider,model:limit.model,
  requests:Math.max(1,Math.floor(limit.requestsPerDay*fraction)),
  // Without a published token ceiling, bound each request by the completion cap
  // plus a conservative input allowance so one day cannot run unbounded.
  tokens:limit.tokensPerDay===null?Math.max(1,Math.floor(limit.requestsPerDay*fraction))*(maximumCompletion+6000):Math.floor(limit.tokensPerDay*fraction),
  perRequestTokens:limit.tokensPerMinute??maximumCompletion+6000,
 })));
}

// Realistic token estimate: about four UTF-8 bytes per token for mixed code
// and prose, plus a typical (not maximum) completion. The old bytes/3 + full
// 2048 completion, never refunded, charged ~8K tokens for a call that really
// used ~3K, so admission declared routes exhausted while providers still had
// quota. Admission stays inside the governed fraction of the verified limit;
// after the call, reconcile() settles the reservation to the provider's
// reported usage (refund or extra charge), so the daily counter tracks real
// tokens. The 0.8 maximum fraction leaves headroom above the estimate.
export const estimateTokens=(inputBytes,maxCompletionTokens)=>Math.ceil(inputBytes/4)+Math.min(maxCompletionTokens,768);
export const actualTokens=usage=>{
 const total=usage?.total_tokens??usage?.totalTokens;
 if(Number.isSafeInteger(total)&&total>0)return total;
 const prompt=usage?.prompt_tokens??usage?.promptTokens??usage?.input_tokens;
 const completion=usage?.completion_tokens??usage?.completionTokens??usage?.output_tokens;
 return Number.isSafeInteger(prompt)&&Number.isSafeInteger(completion)&&prompt+completion>0?prompt+completion:null;
};
// Adaptive lane count: when the day's free capacity is mostly spent, run
// fewer lanes well instead of 12 lanes starving review/publish.
// RADICAL (2026-12-17, team #177 publish 0): 12 parallel lanes each running
// propose+implement+review against one shared daily free budget mathematically
// starve review, the last stage. Evidence: propose12 verify4 review4 publish0,
// 3x free_capacity_exhausted AT REVIEW. The fix is not more pacing slices; it
// is fewer lanes than the budget can carry end-to-end. Three lanes maximum,
// shrinking to one publishable lane as the day is spent.
export const MAX_PUBLISH_LANES=3;
export function adaptiveLaneCount(spentRatio,maxLanes=MAX_PUBLISH_LANES){
 const cap=Math.min(maxLanes,MAX_PUBLISH_LANES);
 // Unknown spend is not healthy spend: one lane until evidence arrives.
 if(!Number.isFinite(spentRatio)||spentRatio<0)return 1;
 if(spentRatio>=0.75)return 1;
 if(spentRatio>=0.5)return 2;
 return cap;
}

// Capacity pacing: standard work (propose/research/advice/test-author) may
// only spend a growing slice of each route's daily cap, so the evening still
// has capacity left. Critical work (implement/review, the stages that turn an
// accepted candidate into a publication) may use the full cap, including the
// reserve standard work cannot touch. Without this, 72 lanes burn every
// route by evening and publish starves (free_capacity_exhausted, publish 0).
export function capacityCeiling(priority,nowMs=Date.now()){
 // Production-first: implement/review/publish (critical) own the reserve
 // from day start. Propose/research may only spend a small growing slice;
 // standard work a larger but still capped slice. Neither can starve the
 // stages that turn a verified candidate into a merged publication.
 // Review reserve FIRST: review is the only stage that can turn a verified
 // candidate into a publication, so it alone may spend 100% of a route.
 // Implement is capped at 65%: it can never burn the last 35% that review
 // needs. Legacy 'critical' keeps full access for non-pipeline callers.
 if(priority==='review')return 1;
 const hour=new Date(nowMs).getUTCHours();
 if(priority==='implement'){
  // Release the review reserve gradually through the UTC day, not only in
  // the final hours: on 2026-12-21 implement hit free_capacity_exhausted
  // from 08:45 UTC (last bot merge #575) while review still ran inside its
  // reserve, so a flat 0.65 ceiling until 21 UTC left capacity idle for
  // ~12h with no candidates to review. The ceiling now rises in steps and
  // review always keeps the last slice plus keyless/local rescue routes.
  // 2026-12-23 evening (team #538-#541, no bot PR since #674 10:38 UTC):
  // most lanes stopped implement free_capacity_exhausted at the 0.82
  // ceiling while review still ran, so only one candidate per run reached
  // verify and each was rejected/failed. The reserve was again trapping
  // capacity review cannot spend alone; steps rise earlier, review keeps
  // the last 6% in the final UTC hour plus keyless/local rescue routes.
  // 2026-12-24 morning Dubai (team 51521154512-51556023141, no bot PR
  // since #691 05:36 UTC): implement free_capacity_exhausted 8x and review
  // 4x at the flat 0.65 ceiling before 10 UTC while lanes sat on exhausted
  // or repeatedly verify-rejected heads; steps now rise from 06 UTC, review
  // keeps the last slice plus keyless/local rescue routes.
  return hour>=23?0.94:hour>=22?0.92:hour>=21?0.9:hour>=18?0.88:hour>=14?0.84:hour>=10?0.8:hour>=6?0.74:0.65;
 }
 if(priority==='critical')return 1;
 if(priority==='propose')return Math.min(0.3,0.1+0.2*(hour/23));
 if(priority==='standard')return Math.min(0.45,0.15+0.3*(hour/23));
 // Least privilege: an unknown/missing priority gets the propose slice,
 // never the standard slice by default.
 return Math.min(0.3,0.1+0.2*(hour/23));
}
// Stop wasting cycles: when the day is mostly spent, propose lanes shrink
// to zero and only critical completion of verified candidates runs.
export function productionGate(spentRatio,maxLanes=MAX_PUBLISH_LANES){
 const lanes=adaptiveLaneCount(spentRatio,maxLanes);
 if(!Number.isFinite(spentRatio)||spentRatio<0)
  return Object.freeze({lanes,propose:false,criticalOnly:true,reason:'capacity_unverified'});
 return Object.freeze({lanes,propose:spentRatio<0.6,criticalOnly:spentRatio>=0.6,
  reason:spentRatio>=0.6?'capacity_reserved_for_publish':spentRatio>=0.5?'capacity_tight':'capacity_healthy'});
}
// Real spent ratio from today's ai_model_daily_budget rows against the
// governed caps: mean over capped routes of the binding (request or token)
// ratio, each capped at 1. Until 2026-12-21 every caller passed 0, so the
// adaptive gate never adapted. No rows is verified zero spend; malformed
// input is null (unverified), never healthy.
export function spentRatio(rows,caps){
 if(!Array.isArray(rows)||!Array.isArray(caps)||!caps.length)return null;
 const byKey=new Map(rows.filter(r=>r&&typeof r==='object')
  .map(r=>[r.provider+'\0'+r.model,r]));
 let sum=0;
 for(const cap of caps){
  const row=byKey.get(cap.provider+'\0'+cap.model);
  if(!row)continue;
  const req=Number.isFinite(row.requests)&&cap.requests>0?row.requests/cap.requests:0;
  const tok=Number.isFinite(row.tokens)&&cap.tokens>0?row.tokens/cap.tokens:0;
  sum+=Math.min(1,Math.max(0,req,tok));
 }
 return sum/caps.length;
}
export function d1ModelBudget(db,{fraction=defaultFreeTierFraction,now=()=>Date.now()}={}){
 if(!db?.prepare)throw Error('budget_storage_required');
 const caps=freeModelCaps(fraction);
 return Object.freeze({
  caps,
  async reserve({providerId,model,inputBytes,maxCompletionTokens,priority}={}){
   const resolved=model??(providerId==='openrouter-free'?'openrouter/free':undefined);
   const cap=caps.find(c=>c.provider===providerId&&c.model===resolved);
   if(!cap||!Number.isSafeInteger(inputBytes)||inputBytes<1||!Number.isSafeInteger(maxCompletionTokens)||
      maxCompletionTokens<1||maxCompletionTokens>maximumCompletion)return {allowed:false};
   const tokens=estimateTokens(inputBytes,maxCompletionTokens);
   const ceiling=capacityCeiling(priority,now());
   const requestCeiling=Math.max(1,Math.floor(cap.requests*ceiling));
   const tokenCeiling=Math.floor(cap.tokens*ceiling);
   // The UPSERT's WHERE applies only to updates; reject an oversized first
   // reservation too, before it can insert a row above the paced ceiling.
   if(tokens>cap.perRequestTokens||tokens>tokenCeiling)return {allowed:false};
   try{
    const result=await db.prepare("INSERT INTO ai_model_daily_budget(provider,model,day,requests,tokens) VALUES (?,?,CAST(unixepoch()/86400 AS INTEGER),1,?) ON CONFLICT(provider,model,day) DO UPDATE SET requests=requests+1,tokens=tokens+excluded.tokens WHERE requests<? AND tokens+excluded.tokens<=?")
     .bind(cap.provider,cap.model,tokens,requestCeiling,tokenCeiling).run();
    return {allowed:result?.meta?.changes===1,tokens};
   }catch{return {allowed:false};}
  },
  // Settle a reservation to provider-reported usage. Refunds overestimates
  // (the common case) and charges underestimates; never below zero, and a
  // missing usage report leaves the estimate standing.
  async reconcile({providerId,model,reservedTokens,usage}={}){
   const actual=actualTokens(usage);
   if(actual===null||!Number.isSafeInteger(reservedTokens)||reservedTokens<1)return {settled:false};
   const delta=actual-reservedTokens;
   if(delta===0)return {settled:true,delta};
   try{
    const result=await db.prepare("UPDATE ai_model_daily_budget SET tokens=MAX(0,tokens+?) WHERE provider=? AND model=? AND day=CAST(unixepoch()/86400 AS INTEGER)")
     .bind(delta,providerId,model).run();
    return {settled:result?.meta?.changes===1,delta};
   }catch{return {settled:false};}
  },
 });
}




