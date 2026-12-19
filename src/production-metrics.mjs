// Sustained-production evidence: bot publications/day, funnel rates, rejects.
// No percentages without denominators; unknown stays unverified.
export function productionMetrics(events=[]){
 const rows=Array.isArray(events)?events:[];
 const pubs=rows.filter(e=>e?.type==='bot_publication'&&e.merged===true);
 const byDay={}; for(const e of pubs){const d=String(e.at??'').slice(0,10); if(/^\d{4}-\d{2}-\d{2}$/.test(d))byDay[d]=(byDay[d]??0)+1;}
 const stages={propose:0,implement:0,verify:0,review:0,publish:0};
 const rejects={};
 for(const e of rows){if(e?.type==='stage'&&e.stage in stages&&e.ok===true)stages[e.stage]++;
  if(e?.type==='reject'&&typeof e.reason==='string')rejects[e.reason]=(rejects[e.reason]??0)+1;}
 const days=Object.keys(byDay).sort();
 return Object.freeze({botPublications:pubs.length,byDay:Object.freeze(byDay),
  sustainedDays:days.filter(d=>byDay[d]>=1).length,
  sustained:days.length>=3&&days.slice(-3).every(d=>byDay[d]>=1),
  stages:Object.freeze(stages),
  publishRate:stages.propose?stages.publish/stages.propose:null,
  rejects:Object.freeze(rejects),
  verdict:pubs.length===0?'no_production':days.length>=3?'sustained_evidence':'early_evidence_not_sustained'});
}
// BullMQ (MIT) queue adapter: gated until Redis host exists; job spec only.
export function bullmqJob({name,lane,attempts=3}={}){
 if(!/^[a-z0-9-]{3,48}$/.test(name??'')||!lane)return {ok:false,errors:['bad_job']};
 return {ok:true,queue:'badp-production',name,data:{lane},
  opts:{attempts:Math.min(5,Math.max(1,attempts)),backoff:{type:'exponential',delay:60000},
  removeOnComplete:100,removeOnFail:100},licence:'MIT',gated:'redis_host_required'};
}
// Playwright MCP (Apache-2.0): pinned, read-only tools, untrusted output.
export function playwrightMcpConfig({version}={}){
 if(!version||/latest/i.test(version))return {ok:false,errors:['unpinned_version']};
 return {ok:true,licence:'Apache-2.0',command:'npx',args:['@playwright/mcp@'+version,'--headless','--isolated'],
  toolAllowlist:['browser_snapshot','browser_navigate','browser_console_messages'],
  outputTrust:'untrusted',credentials:false};
}
