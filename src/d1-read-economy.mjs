// D1 free tier: 5,000,000 rows read/day. Reads are the scarce resource, so
// reference data is cached per process and quota exhaustion defers work
// instead of retry-hammering a blocked database.
export const isD1QuotaError=e=>/d1_(429|403)|rows read|daily.*limit|quota/iu.test(String(e?.message??e));
export function cachedStatement(statement,{ttlMs=60000,now=()=>Date.now()}={}){
 const cache=new Map();
 return async(sql,...params)=>{
  if(!/^\s*SELECT/iu.test(sql))return statement(sql,...params);
  const key=sql+'\n'+JSON.stringify(params),hit=cache.get(key);
  if(hit&&now()-hit.at<ttlMs)return hit.value;
  try{const value=await statement(sql,...params);cache.set(key,{at:now(),value});return value;}
  catch(e){if(hit&&isD1QuotaError(e))return hit.value;throw e;}
 };
}
export const d1DeferReason=e=>isD1QuotaError(e)?'d1_quota_deferred':null;
