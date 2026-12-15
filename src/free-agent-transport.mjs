import {createRotatingInfer} from './free-route-rotation.mjs';

// Host-side routing for the free agents. Keys stay in this process; agents see
// only the returned text. Rotation across distinct free providers and models,
// per-model daily admission, and an optional local open-weight fallback.
export function createFreeAgentInfer({db,groqApiKey,groqFreeVerified=false,openrouterApiKey,cerebrasApiKey,sambanovaApiKey,workersAiToken,zaiApiKey,llm7ApiKey,deepinfraApiKey,cohereApiKey,nvidiaApiKey,geminiApiKey,localPort=null,fraction,fetcher=fetch,now,feedback,onUsage}={}){
 const rotation=createRotatingInfer({db,keys:{groq:groqApiKey,openrouter:openrouterApiKey,cerebras:cerebrasApiKey,sambanova:sambanovaApiKey,workersAi:workersAiToken,zai:zaiApiKey,llm7:llm7ApiKey,deepinfra:deepinfraApiKey,cohere:cohereApiKey,nvidia:nvidiaApiKey,gemini:geminiApiKey},groqFreeVerified,localPort,fraction,fetcher,now,feedback,
  onAttempt:a=>{if(['accepted','validated','invalid_proposal'].includes(a.outcome))onUsage?.({agent:a.agent,route:a.route,usage:a.usage});}});
 return rotation.infer;
}


