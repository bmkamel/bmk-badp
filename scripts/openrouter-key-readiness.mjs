import {pathToFileURL} from 'node:url';
// Authentication-only metadata request. No completion, model routing, key
// identifiers, response labels, raw errors, or credential values in logs.
export async function openRouterKeyReadiness(apiKey,{fetcher=fetch}={}){
 if(typeof apiKey!=='string'||!apiKey.trim())return 'key_missing';
 try{
  const response=await fetcher('https://openrouter.ai/api/v1/key',{method:'GET',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000),headers:{authorization:'Bearer '+apiKey}});
  if(response.status===401)return 'auth_rejected';
  if(response.status===403)return 'policy_rejected';
  if(response.status===429)return 'rate_limited';
  if(!response.ok)return 'metadata_unavailable';
  if(!response.body)return 'metadata_unverified';
  const reader=response.body.getReader();let length=0;const chunks=[];
  try{while(true){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>32768)return 'metadata_unverified';chunks.push(value);}}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
  const data=JSON.parse(Buffer.concat(chunks).toString('utf8')).data;
  if(!data||typeof data.is_free_tier!=='boolean')return 'metadata_unverified';
  if(data.is_management_key===true||data.is_provisioning_key===true)return 'management_key_rejected';
  return 'authenticated';
 }catch{return 'metadata_unavailable';}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const primary=await openRouterKeyReadiness(process.env.OPENROUTER_API_KEY);
 const backup=await openRouterKeyReadiness(process.env.OPENROUTER_API_KEY_2);
 console.log('OpenRouter primary: '+primary);
 console.log('OpenRouter backup: '+backup);
 console.log('Authentication metadata only; no inference or quota reset.');
 if(backup!=='authenticated')process.exitCode=1;
}
