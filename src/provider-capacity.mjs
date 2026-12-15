// Keep the non-reserving capacity preflight aligned with every provider the
// engineering router can use. This only reports capacity; each real call still
// requires the atomic provider-specific D1 reservation.
export const freeCapacityProviders=Object.freeze(['groq','openrouter-free','cerebras','workers-ai']);
const providers=freeCapacityProviders;
export function planFreeCapacity({rows,configured,day,requiredCalls=1,requiredUnits=18048}={}){
 if(!Array.isArray(rows)||!Array.isArray(configured)||!Number.isSafeInteger(day)||day<0||!Number.isInteger(requiredCalls)||requiredCalls<1||requiredCalls>8||!Number.isSafeInteger(requiredUnits)||requiredUnits<1||requiredUnits>300000)throw Error('invalid_capacity');
 const choices=[];
 for(const provider of providers){
 if(!configured.some(c=>c?.id===provider&&c.verifiedFree===true))continue;
 const matching=rows.filter(r=>r.provider===provider&&r.day===day);
 if(matching.length>1)throw Error('ambiguous_budget');
 const r=matching[0]??{requests:0,units:0};
 if(!Number.isSafeInteger(r.requests)||r.requests<0||!Number.isSafeInteger(r.units)||r.units<0)throw Error('invalid_budget_row');
 if(r.requests+requiredCalls<=8&&r.units+requiredUnits<=300000)choices.push({provider,remainingRequests:8-r.requests,remainingUnits:300000-r.units});
 }
 choices.sort((a,b)=>b.remainingRequests-a.remainingRequests||b.remainingUnits-a.remainingUnits||a.provider.localeCompare(b.provider));
 return Object.freeze({state:choices.length?'candidate':'deferred',candidates:Object.freeze(choices.map(Object.freeze)),reservationRequired:true});
}
