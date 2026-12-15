import {createRotatingInfer} from './free-route-rotation.mjs';

// Host-side routing for the free agents. Keys stay in this process; agents see
// only the returned text. Rotation across distinct free providers and models,
// per-model daily admission, and an optional local open-weight fallback.
export function createFreeAgentInfer({db,groqApiKey,groqFreeVerified=false,openrouterApiKey,cerebrasApiKey,sambanovaApiKey,workersAiToken,localPort=null,fraction,fetcher=fetch,now,feedback,onUsage}={}){
 const rotation=createRotatingInfer({db,keys:{groq:groqApiKey,openrouter:openrouterApiKey,cerebras:cerebrasApiKey,sambanova:sambanovaApiKey,workersAi:workersAiToken},groqFreeVerified,localPort,fraction,fetcher,now,feedback,
  onAttempt:a=>{if(['accepted','validated','invalid_proposal'].includes(a.outcome))onUsage?.({agent:a.agent,route:a.route,usage:a.usage});}});
 return rotation.infer;
}

