// Owner-authenticated, read-only operational status. Never exposes lease tokens,
// source files, knowledge text or audit payloads.
export async function engineeringReadinessRoute(request,env,headers){
 const reply=(body,status=200)=>Response.json(body,{status,headers});
 if(request.method!=='GET')return reply({error:'method_not_allowed'},405);
 if(!env.ENGINE_DB?.prepare)return reply({error:'storage_unavailable'},503);
 try{
 const db=env.ENGINE_DB;
 const tables=await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('engineering_knowledge','engineering_repository_leases','engineering_skill_audit')").all();
 const available=tables.results?.length===3;
 const budget=await db.prepare("SELECT provider,requests,units FROM ai_daily_budget WHERE day=CAST(unixepoch()/86400 AS INTEGER) AND provider IN ('groq','openrouter-free','cerebras','workers-ai')").all();
 if(!Array.isArray(budget.results))throw Error('budget_unavailable');
 const counts=available?await db.prepare("SELECT (SELECT count(*) FROM engineering_repository_leases) AS activeLeases,(SELECT count(*) FROM engineering_skill_audit) AS auditEvents,(SELECT count(*) FROM engineering_knowledge) AS knowledgeEntries").first():null;
 return reply({sourceSha:env.SOURCE_SHA??null,storageReady:available,counts,budget:budget.results.map(r=>({provider:r.provider,requests:r.requests,units:r.units})),productionReady:false,qualificationStatus:'independent_live_evidence_required'});
 }catch{return reply({error:'readiness_unavailable'},503);}
}
