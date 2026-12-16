// Final D1 read economy: the free tier allows 5,000,000 rows read/day and
// production must never stall on it. Strategy: budget every stage, pace
// nonessential reads before exhaustion, and always reserve headroom for
// auth + publish. Target at full production (6 tasks/hr, 12 lanes):
// under 1,000,000 rows/day, i.e. 20% of the free limit. See
// docs/d1-final-economy.md for the audit and the math.
export const D1_DAILY_LIMIT=5_000_000;
export const D1_DAILY_TARGET=1_000_000;
// Reads that must never be starved: sign-in session/transaction checks and
// the publish gate. Everything else defers first.
export const ESSENTIAL_STAGES=new Set(['auth','publish']);
// Per-stage daily read budgets (rows). Sum stays under the target.
export const STAGE_BUDGETS=Object.freeze({
 auth:20_000,          // session + oauth transaction point reads
 publish:60_000,       // publish gate rechecks
 director:180_000,     // assignment cycles, counter-based
 lanes:420_000,        // 12 lanes x stages, snapshot reference data
 queue:120_000,        // engineering queue polling, indexed
 office:150_000,       // 5-min cache, capped limits
 chat:50_000,          // 30s poll only while open, indexed
});
export const budgetTotal=()=>Object.values(STAGE_BUDGETS).reduce((a,b)=>a+b,0);

// Quota-aware pacing: given today's estimated reads and the UTC hour,
// decide whether a stage may read now. Essential stages always may.
// Nonessential stages defer when usage is ahead of the linear day curve
// against the TARGET (not the hard limit), so production slows its
// optional reads long before the database refuses essential ones.
export function pacingDecision({stage,usedEstimate=0,hourUtc=0}={}){
 if(ESSENTIAL_STAGES.has(stage))return {allow:true,reason:'essential_reserve'};
 const budget=STAGE_BUDGETS[stage]??50_000;
 const dayFraction=Math.min(1,Math.max(0,(hourUtc+1)/24));
 const allowance=budget*Math.max(dayFraction,1/24)*1.5; // burst headroom
 if(usedEstimate>=budget)return {allow:false,reason:'stage_budget_exhausted',defer:true};
 if(usedEstimate<=allowance)return {allow:true,reason:'within_budget'};
 return {allow:false,reason:'ahead_of_pace',defer:true};
}

// Count rows actually returned so stages can log/estimate usage instead of
// guessing. Wraps a statement(sql,...params)->{results} function.
export function meteredStatement(statement,{stage='lanes',log=()=>{}}={}){
 let rows=0,queries=0;
 const wrapped=async(sql,...params)=>{
  const out=await statement(sql,...params);
  if(/^\s*SELECT/iu.test(sql)){queries++;rows+=out?.results?.length??0;}
  return out;
 };
 wrapped.usage=()=>({stage,queries,rows,budget:STAGE_BUDGETS[stage]??null});
 wrapped.report=()=>{const u=wrapped.usage();log(`d1_reads stage=${u.stage} queries=${u.queries} rows=${u.rows} budget=${u.budget}`);return u;};
 return wrapped;
}

// Reference-data snapshot: the propose stage reads roles/budget/proposals
// once and hands later stages (and sibling lanes via artifact) a frozen
// copy, so 12 lanes x 4 stages stop re-reading the same tables.
export function makeSnapshot(data,{now=()=>Date.now(),ttlMs=15*60_000}={}){
 return Object.freeze({at:now(),ttlMs,data:Object.freeze({...data})});
}
export const snapshotFresh=(snap,{now=()=>Date.now()}={})=>Boolean(snap&&now()-snap.at<snap.ttlMs);

// Daily estimate model used by docs/tests: rows/day at full production.
export function estimateDailyReads({
 officeRefreshesPerDay=288,officeRowsPerRefresh=370,       // 5-min cache, 24h open
 directorCyclesPerDay=144,directorRowsPerCycle=900,        // counter/index reads
 laneRunsPerDay=288,laneRowsPerRun=1_200,                  // 12 lanes x 24 cycles
 queuePollsPerDay=1_440,queueRowsPerPoll=60,
 authReadsPerDay=5_000,chatRowsPerDay=30_000,publishRowsPerDay=40_000,
}={}){
 const parts={
  office:officeRefreshesPerDay*officeRowsPerRefresh,
  director:directorCyclesPerDay*directorRowsPerCycle,
  lanes:laneRunsPerDay*laneRowsPerRun,
  queue:queuePollsPerDay*queueRowsPerPoll,
  auth:authReadsPerDay,chat:chatRowsPerDay,publish:publishRowsPerDay,
 };
 return {...parts,total:Object.values(parts).reduce((a,b)=>a+b,0)};
}
