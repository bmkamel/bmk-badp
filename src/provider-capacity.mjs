// Keep the non-reserving capacity preflight aligned with every provider the
// engineering router can use. This only reports capacity; each real call still
// requires the atomic provider-specific D1 reservation.
//
// Caps are derived from the verified free limits (src/free-model-budget.mjs)
// scaled by the governed fraction, aggregated across each provider's models.
// The previous hard-coded 8 requests/day/provider preflight throttled the
// whole team far below the verified free quotas (e.g. Groq alone allows
// 250 requests/day/model even at the default 25% fraction).
import {freeModelCaps,defaultFreeTierFraction} from './free-model-budget.mjs';
export const freeCapacityProviders=Object.freeze(['groq','openrouter-free','cerebras','workers-ai','sambanova','zai','ovh','llm7','pollinations','deepinfra','cohere','nvidia','gemini']);
const providers=freeCapacityProviders;
export function providerFreeCaps(fraction=defaultFreeTierFraction){
 const caps=new Map(providers.map(p=>[p,{provider:p,requests:0,units:0}]));
 for(const cap of freeModelCaps(fraction)){
  const entry=caps.get(cap.provider);
  if(!entry)continue;
  entry.requests+=cap.requests;
  entry.units+=cap.tokens;
 }
 return Object.freeze([...caps.values()].map(Object.freeze));
}
export function planFreeCapacity({rows,configured,day,requiredCalls=1,requiredUnits=18048,fraction=defaultFreeTierFraction}={}){
 const caps=providerFreeCaps(fraction);
 const maxCalls=Math.max(...caps.map(c=>c.requests));
 const maxUnits=Math.max(...caps.map(c=>c.units));
 if(!Array.isArray(rows)||!Array.isArray(configured)||!Number.isSafeInteger(day)||day<0||!Number.isInteger(requiredCalls)||requiredCalls<1||requiredCalls>maxCalls||!Number.isSafeInteger(requiredUnits)||requiredUnits<1||requiredUnits>maxUnits)throw Error('invalid_capacity');
 const choices=[];
 for(const cap of caps){
 const provider=cap.provider;
 if(!configured.some(c=>c?.id===provider&&c.verifiedFree===true))continue;
 const matching=rows.filter(r=>r.provider===provider&&r.day===day);
 if(matching.length>1)throw Error('ambiguous_budget');
 const r=matching[0]??{requests:0,units:0};
 if(!Number.isSafeInteger(r.requests)||r.requests<0||!Number.isSafeInteger(r.units)||r.units<0)throw Error('invalid_budget_row');
 if(r.requests+requiredCalls<=cap.requests&&r.units+requiredUnits<=cap.units)choices.push({provider,remainingRequests:cap.requests-r.requests,remainingUnits:cap.units-r.units});
 }
 choices.sort((a,b)=>b.remainingRequests-a.remainingRequests||b.remainingUnits-a.remainingUnits||a.provider.localeCompare(b.provider));
 return Object.freeze({state:choices.length?'candidate':'deferred',candidates:Object.freeze(choices.map(Object.freeze)),reservationRequired:true});
}

