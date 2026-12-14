// Cerebras Inference, OpenAI-compatible. The key comes only from the
// CEREBRAS_API_KEY secret, and every request is admitted against BADP's own
// per-model daily budget first. Usage draws on the account's free trial
// credit. When the credit or a limit is exhausted the call fails over to the
// next free route; no paid path exists (no billing is configured by BADP).
// Limits: https://inference-docs.cerebras.ai/support/rate-limits (checked 2026-12-14).
const models=new Set(['gpt-oss-120b','qwen-3.8-27b']);
export const cerebrasSecretPattern=/-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:gsk_|ghp_|github_pat_|sk-proj-|sk-or-v1-|csk-)[A-Za-z0-9_-]{16,}/;
export function createCerebrasTransport({apiKey,model='gpt-oss-120b',admission,fetcher=fetch,onUsage,maxCompletionTokens=2048}={}){
 if(typeof apiKey!=='string'||!apiKey.trim()||!models.has(model)||typeof admission?.reserve!=='function'||
    !Number.isSafeInteger(maxCompletionTokens)||maxCompletionTokens<1||maxCompletionTokens>2048)throw Error('cerebras_not_authorized');
 let busy=false;
 return async ({messages,jsonOutput=false}={})=>{
  if(busy)throw Error('cerebras_busy');
  if(!Array.isArray(messages)||messages.length<2||messages.length>4||messages[0]?.role!=='system'||
     messages.some(m=>!['system','user','assistant'].includes(m?.role)||typeof m.content!=='string')||Buffer.byteLength(JSON.stringify(messages))>32000)throw Error('invalid_messages');
  if(cerebrasSecretPattern.test(JSON.stringify(messages)))throw Error('possible_secret');
  busy=true;
  try{
   const permit=await admission.reserve({providerId:'cerebras',model,maxCompletionTokens,inputBytes:Buffer.byteLength(JSON.stringify(messages))});
   if(permit?.allowed!==true)throw Error('cerebras_quota_denied');
   let r;
   try{
    r=await fetcher('https://api.cerebras.ai/v1/chat/completions',{method:'POST',redirect:'error',signal:AbortSignal.timeout(90000),
     headers:{authorization:'Bearer '+apiKey,'content-type':'application/json'},
     body:JSON.stringify({model,messages:messages.map(m=>({role:m.role,content:m.content})),max_completion_tokens:maxCompletionTokens,temperature:0,stream:false,
      reasoning_effort:'low',...(jsonOutput===true?{response_format:{type:'json_object'}}:{})})});
   }catch{throw Error('cerebras_unavailable');}
   if(r.status===429)throw Error('cerebras_rate_limit');
   // 402: trial credit used up. Treated as today's quota, never as a reason to pay.
   if(r.status===402)throw Error('cerebras_quota_denied');
   if(r.status===401||r.status===403)throw Error('cerebras_not_authorized');
   if(!r.ok)throw Error('cerebras_unavailable');
   const text=await r.text();
   if(Buffer.byteLength(text)>350000)throw Error('cerebras_response_limit');
   let data;
   try{data=JSON.parse(text);}catch{throw Error('invalid_cerebras_response');}
   if(data.choices?.[0]?.finish_reason!=='stop'||typeof data.choices[0].message?.content!=='string')throw Error('invalid_cerebras_response');
   onUsage?.(data.usage);
   return data.choices[0].message.content;
  }finally{busy=false;}
 };
}
