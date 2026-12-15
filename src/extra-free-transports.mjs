// Additional free routes, all OpenAI-compatible, following the SambaNova
// transport pattern: one key per provider (or keyless where the provider
// documents an anonymous tier), per-model D1 admission before every call,
// secret-pattern rejection, and error names the rotation can classify.
// No paid path exists anywhere here: 402 is quota, never a reason to pay.
//
// Licence/data caveats (checked 2026-12-15):
// - zai: GLM Flash models are permanently $0; limits unpublished, dynamic
//   concurrency (~1 concurrent). Conservative caps in free-model-budget.
// - ovh: keyless anonymous tier, 2 req/min per IP per model; runner IPs are
//   shared, so this is an emergency route only.
// - llm7 / pollinations: keyless gateways, fragile unpublished limits,
//   emergency only. Pollinations classic tier is legacy.
// - deepinfra: $5 signup trial credit, no card; expires like Cerebras trial.
// - cohere: trial key 1,000 calls/month, evaluation licence only.
// - nvidia: free developer endpoints ~40 RPM, prototyping/research/testing
//   licence only; never a production dependency.
// - gemini: free tier data is used to improve Google products, so this route
//   is restricted to explicitly public prompts (publicOnly in rotation).
const secretPattern=/-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:gsk_|ghp_|github_pat_|sk-proj-|sk-or-v1-|csk-)[A-Za-z0-9_-]{16,}/;
export const extraFreeProviders=Object.freeze({
 zai:Object.freeze({endpoint:'https://api.z.ai/api/paas/v4/chat/completions',models:Object.freeze(['glm-4.7-flash','glm-4.5-flash']),keyRequired:true}),
 ovh:Object.freeze({endpoint:'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions',models:Object.freeze(['gpt-oss-120b']),keyRequired:false}),
 llm7:Object.freeze({endpoint:'https://api.llm7.io/v1/chat/completions',models:Object.freeze(['gpt-oss:20b']),keyRequired:false,anonymousKey:'unused'}),
 pollinations:Object.freeze({endpoint:'https://text.pollinations.ai/openai',models:Object.freeze(['openai-fast']),keyRequired:false}),
 deepinfra:Object.freeze({endpoint:'https://api.deepinfra.com/v1/openai/chat/completions',models:Object.freeze(['meta-llama/Llama-3.3-70B-Instruct']),keyRequired:true}),
 cohere:Object.freeze({endpoint:'https://api.cohere.com/compatibility/v1/chat/completions',models:Object.freeze(['command-a-03-2025']),keyRequired:true}),
 nvidia:Object.freeze({endpoint:'https://integrate.api.nvidia.com/v1/chat/completions',models:Object.freeze(['meta/llama-3.3-70b-instruct']),keyRequired:true}),
 gemini:Object.freeze({endpoint:'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',models:Object.freeze(['gemini-2.5-flash','gemini-2.5-flash-lite']),keyRequired:true}),
});
export function createExtraFreeTransport({provider,apiKey,model,admission,fetcher=fetch,onUsage,maxCompletionTokens=2048}={}){
 const config=extraFreeProviders[provider];
 if(!config||!config.models.includes(model)||typeof admission?.reserve!=='function'||
    (config.keyRequired&&(typeof apiKey!=='string'||!apiKey.trim()))||
    !Number.isSafeInteger(maxCompletionTokens)||maxCompletionTokens<1||maxCompletionTokens>2048)
  throw Error(provider+'_not_authorized');
 let busy=false;
 return async ({messages,jsonOutput=false}={})=>{
  if(busy)throw Error(provider+'_rate_limit');
  if(!Array.isArray(messages)||messages.length<2||messages.length>4||messages[0]?.role!=='system'||
     messages.some(m=>!['system','user','assistant'].includes(m?.role)||typeof m.content!=='string')||Buffer.byteLength(JSON.stringify(messages))>32000)throw Error('invalid_messages');
  if(secretPattern.test(JSON.stringify(messages)))throw Error('possible_secret');
  busy=true;
  try{
   const permit=await admission.reserve({providerId:provider,model,maxCompletionTokens,inputBytes:Buffer.byteLength(JSON.stringify(messages))});
   if(permit?.allowed!==true)throw Error(provider+'_quota_denied');
   const headers={'content-type':'application/json'};
   const key=typeof apiKey==='string'&&apiKey.trim()?apiKey:config.anonymousKey;
   if(key)headers.authorization='Bearer '+key;
   let r;
   try{
    r=await fetcher(config.endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(90000),headers,
     body:JSON.stringify({model,messages:messages.map(m=>({role:m.role,content:m.content})),max_tokens:maxCompletionTokens,temperature:0,stream:false,
...(jsonOutput===true&&provider!=='pollinations'?{response_format:{type:'json_object'}}:{})})});
   }catch{throw Error(provider+'_unavailable');}
   if(r.status===429)throw Error(provider+'_rate_limit');
   if(r.status===402)throw Error(provider+'_quota_denied');
   if(r.status===401||r.status===403)throw Error(provider+'_not_authorized');
   if(!r.ok)throw Error(provider+'_unavailable');
   const text=await r.text();
   if(Buffer.byteLength(text)>350000)throw Error(provider+'_response_limit');
   let data;
   try{data=JSON.parse(text);}catch{throw Error('invalid_'+provider+'_response');}
   if(!['stop','length'].includes(data.choices?.[0]?.finish_reason)||typeof data.choices[0].message?.content!=='string')throw Error('invalid_'+provider+'_response');
   onUsage?.(data.usage);
   return data.choices[0].message.content;
  }finally{busy=false;}
 };
}
