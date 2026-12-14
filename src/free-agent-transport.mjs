import {createGroqTransport} from './groq-transport.mjs';
import {createOpenRouterFreeTransport} from './openrouter-free.mjs';
import {d1ModelBudget} from './free-model-budget.mjs';

const transient=/^(cloud_quota_denied|cloud_rate_limited|cloud_upstream_unavailable|groq_quota_denied|groq_rate_limit|groq_unavailable)$/u;

// Host-side routing for the free agents. Keys stay in this process; agents see
// only the returned text. Each attempt is admitted against the per-model daily
// cap first. Only availability and quota failures move to the next free route.
export function createFreeAgentInfer({db,groqApiKey,groqFreeVerified=false,openrouterApiKey,fraction,fetcher=fetch,onUsage}={}){
 const admission=d1ModelBudget(db,{fraction});
 const present=v=>typeof v==='string'&&v.trim().length>0;
 return async ({agent,messages})=>{
  let last=Error('free_route_unconfigured');
  for(const route of agent.route){
   let call;
   if(route.provider==='groq'&&groqFreeVerified===true&&present(groqApiKey))
    call=createGroqTransport({apiKey:groqApiKey,model:route.model,admission,freePlanVerified:true,publicSourceApproved:true,fetcher,onUsage:u=>onUsage?.({agent:agent.id,...route,usage:u})});
   else if(route.provider==='openrouter-free'&&present(openrouterApiKey))
    call=createOpenRouterFreeTransport({apiKey:openrouterApiKey,admission,publicSourceApproved:true,fetcher,onUsage:u=>onUsage?.({agent:agent.id,...route,usage:u})});
   else continue;
   try{return {content:await call({messages,jsonOutput:true}),provider:route.provider,model:route.model};}
   catch(error){last=error;if(!transient.test(error.message))throw error;}
  }
  throw last;
 };
}
