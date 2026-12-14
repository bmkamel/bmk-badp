// Cloudflare Workers AI over the REST API (OpenAI-compatible Chat Completions),
// called from GitHub Actions, not from the deployed Worker. The token comes only
// from the CLOUDFLARE_WORKERS_AI_TOKEN secret, scoped to Workers AI Read + Edit;
// the deploy token CLOUDFLARE_API_TOKEN is never used here.
// Free allocation: 10,000 Neurons/day on both Workers plans; on Workers Paid the
// overage is billed, so BADP admits far less than that (see free-model-budget.mjs)
// and treats any daily-limit error as today's quota, never as a reason to pay.
// https://developers.cloudflare.com/workers-ai/platform/pricing/ (checked 2026-12-14).
export const workersAiAccountId='bae249433042911808956a8d6f145ba2';
const models=new Set(['@cf/google/gemma-4-26b-a4b-it']);
export const workersAiSecretPattern=/-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:gsk_|ghp_|github_pat_|sk-proj-|sk-or-v1-|csk-)[A-Za-z0-9_-]{16,}/;
// 4006: daily free allocation used up (Workers Free). Any message naming the
// daily allocation or neurons is treated the same way.
const dailyLimit=/\b4006\b|daily free allocation|neurons/iu;
export function createWorkersAiTransport({apiToken,model='@cf/google/gemma-4-26b-a4b-it',accountId=workersAiAccountId,admission,fetcher=fetch,onUsage,maxCompletionTokens=2048}={}){
 if(typeof apiToken!=='string'||!apiToken.trim()||!models.has(model)||!/^[0-9a-f]{32}$/u.test(accountId)||typeof admission?.reserve!=='function'||
    !Number.isSafeInteger(maxCompletionTokens)||maxCompletionTokens<1||maxCompletionTokens>2048)throw Error('workers_ai_not_authorized');
 let busy=false;
 return async ({messages,jsonOutput=false}={})=>{
  if(busy)throw Error('workers_ai_busy');
  if(!Array.isArray(messages)||messages.length<2||messages.length>4||messages[0]?.role!=='system'||
     messages.some(m=>!['system','user','assistant'].includes(m?.role)||typeof m.content!=='string')||Buffer.byteLength(JSON.stringify(messages))>32000)throw Error('invalid_messages');
  if(workersAiSecretPattern.test(JSON.stringify(messages)))throw Error('possible_secret');
  busy=true;
  try{
   const permit=await admission.reserve({providerId:'workers-ai',model,maxCompletionTokens,inputBytes:Buffer.byteLength(JSON.stringify(messages))});
   if(permit?.allowed!==true)throw Error('workers_ai_quota_denied');
   let r;
   try{
    r=await fetcher('https://api.cloudflare.com/client/v4/accounts/'+accountId+'/ai/v1/chat/completions',{method:'POST',redirect:'error',signal:AbortSignal.timeout(90000),
     headers:{authorization:'Bearer '+apiToken,'content-type':'application/json'},
     body:JSON.stringify({model,messages:messages.map(m=>({role:m.role,content:m.content})),max_tokens:maxCompletionTokens,temperature:0,stream:false,
      chat_template_kwargs:{enable_thinking:false},options:{rejectIfBusy:true},...(jsonOutput===true?{response_format:{type:'json_object'}}:{})})});
   }catch{throw Error('workers_ai_unavailable');}
   if(!r.ok){
    // The daily-allocation error is recognised whatever status carries it.
    const body=(await r.text().catch(()=>'')).slice(0,4000);
    if(dailyLimit.test(body))throw Error('workers_ai_quota_denied');
    if(r.status===429)throw Error('workers_ai_rate_limit');
    if(r.status===401||r.status===403)throw Error('workers_ai_not_authorized');
    throw Error('workers_ai_unavailable');
   }
   const text=await r.text();
   if(Buffer.byteLength(text)>350000)throw Error('workers_ai_response_limit');
   let data;
   try{data=JSON.parse(text);}catch{throw Error('invalid_workers_ai_response');}
   if(data.choices?.[0]?.finish_reason!=='stop'||typeof data.choices[0].message?.content!=='string')throw Error('invalid_workers_ai_response');
   onUsage?.(data.usage);
   return data.choices[0].message.content;
  }finally{busy=false;}
 };
}
