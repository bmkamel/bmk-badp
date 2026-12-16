// Reliability / evals core: pure, offline, never-paid. It measures recorded
// attempts and merged bot publications; it grants no authority, calls no
// model, and never turns untrusted model output into prompt text. Lessons are
// fixed trusted strings keyed by a rejection category, so recall can travel
// into prompts without becoming an instruction-injection channel.

export const TASK_TYPES=Object.freeze(['maintenance','research','benchmark','ci-repair','ui','docs','security','other']);
export function taskTypeOf(gapOrType){
 const v=String(gapOrType??'').toLowerCase();
 if(TASK_TYPES.includes(v))return v;
 if(v.startsWith('maintenance-'))return 'maintenance';
 if(v.startsWith('benchmark-'))return 'benchmark';
 if(/ci|workflow|dispatch|self-wake/.test(v))return 'ci-repair';
 if(/security|auth|oauth|secret/.test(v))return 'security';
 if(/office|dashboard|ui|chat|theme|locale|mobile|keyboard/.test(v))return 'ui';
 if(/docs|readme|state/.test(v))return 'docs';
 if(v)return 'research';
 return 'other';
}

// Rejection-reason taxonomy. Every non-success outcome maps to exactly one
// category with a fixed lesson; unknown reasons stay visible as `unknown`
// instead of being silently dropped or guessed into a flattering bucket.
export const REJECTION_TAXONOMY=Object.freeze({
 capacity:{retryable:true,lesson:'Free capacity was exhausted. Keep the candidate small, prefer the cheapest eligible free route, and defer rather than retrying in a hot loop; never fall back to a paid route.'},
 qa_baseline:{retryable:true,lesson:'The locked acceptance test did not fail on the unmodified base. Write a meaningful independent test that fails before the change and passes only when the contract is met.'},
 qa_candidate:{retryable:true,lesson:'The candidate did not pass its locked acceptance test. Re-read the full contract and every acceptance line before patching; check exact find strings against current source.'},
 qa_regression:{retryable:true,lesson:'The candidate passed its acceptance test but broke the repository suite. Preserve existing behaviour, exports and bilingual labels; prefer the smallest additive change.'},
 review_rejected:{retryable:true,lesson:'Independent review rejected the candidate. Address scope, evidence and acceptance explicitly; do not widen allowed paths or weaken governance to pass.'},
 scope_or_policy:{retryable:false,lesson:'The work touched protected scope or policy. Stay inside the contract allowed paths, keep quorum/independence/pause gates intact, and hold instead of improvising authority.'},
 stale_base:{retryable:true,lesson:'The base moved under the candidate. Re-derive the contract and locked test on current main; never merge or publish from a stale revision.'},
 duplicate:{retryable:false,lesson:'Equivalent work already exists or is in flight. Check open and recently merged bot work before claiming; pick the next unclaimed gap instead of redoing it.'},
 invalid_output:{retryable:true,lesson:'A model reply failed parsing or schema validation. Return exactly one JSON object matching requiredOutputSchema, no extra keys, respecting every maxLength and maxItems.'},
 no_effect:{retryable:true,lesson:'The patch had no effect or did not apply. Verify each find string exists verbatim in current source and that the change alters observable behaviour.'},
 held:{retryable:false,lesson:'The attempt was held without a retryable category. Keep evidence explicit, state the blocker plainly, and do not claim progress that is not merged and deployed.'},
 unknown:{retryable:false,lesson:'The rejection reason was not recognised. Record a fixed outcome category next time so the failure can be learned from instead of repeated.'},
});
export function classifyRejection(input){
 const raw=String(typeof input==='string'?input:(input?.outcome??input?.summary??input?.reason??input?.decision??'')).toLowerCase();
 if(!raw||raw==='handoff_ready'||raw==='done'||raw==='deployed'||raw==='verified')return null;
 if(/capacity|quota|rate.?limit|429|free_capacity/.test(raw))return 'capacity';
 if(/qa_baseline|baseline.*(pass|not fail)|test.*did not fail/.test(raw))return 'qa_baseline';
 if(/qa_regression|regression|suite.*fail/.test(raw))return 'qa_regression';
 if(/qa_candidate|candidate.*fail|acceptance.*fail/.test(raw))return 'qa_candidate';
 if(/review|verdict.*reject|approve.*fail/.test(raw))return 'review_rejected';
 if(/protected|policy|scope|possible_secret|secret|paused|governance/.test(raw))return 'scope_or_policy';
 if(/stale|base.*moved|head changed/.test(raw))return 'stale_base';
 if(/duplicate|already|conflict|attempts_exhausted/.test(raw))return 'duplicate';
 if(/invalid|parse|schema|json|no_output/.test(raw))return 'invalid_output';
 if(/no_effect|does not apply|not found in source/.test(raw))return 'no_effect';
 if(raw==='held'||/held|blocked|needs_owner/.test(raw))return 'held';
 return 'unknown';
}
export const lessonFor=category=>REJECTION_TAXONOMY[category]?.lesson??REJECTION_TAXONOMY.unknown.lesson;

const num=v=>Number.isFinite(Number(v))?Number(v):null;
const pct=(a,b)=>b?Math.round(a/b*1000)/10:0;
const median=list=>{if(!list.length)return null;const s=[...list].sort((a,b)=>a-b);return s[Math.floor((s.length-1)/2)];};
const p90=list=>{if(!list.length)return null;const s=[...list].sort((a,b)=>a-b);return s[Math.min(s.length-1,Math.ceil(s.length*.9)-1)];};
// Attempts accept agent_activity rows ({task,state,summary,started_at,ended_at})
// or eval records ({gap,type,outcome,startedAt,endedAt}).
export function normalizeAttempt(a){
 const gap=a?.task??a?.gap??a?.kind??'';
 const outcome=a?.summary??a?.outcome??a?.reason??(a?.state==='done'?'handoff_ready':a?.state??'');
 const started=num(a?.started_at??a?.startedAt),ended=num(a?.ended_at??a?.endedAt);
 return {gap:String(gap),type:taskTypeOf(a?.type??gap),state:a?.state??(outcome==='handoff_ready'?'done':'failed'),
  outcome:String(outcome??''),category:classifyRejection(outcome),startedAt:started,endedAt:ended,
  cycleSeconds:started!=null&&ended!=null&&ended>=started?ended-started:null,runId:a?.run_id??a?.runId??null};
}
const isSuccess=a=>a.outcome==='handoff_ready'||a.state==='done';
const isTerminal=a=>isSuccess(a)||['failed','needs_owner'].includes(a.state)||Boolean(a.category);

// Benchmark/eval suite: fixed task-type cases scored from recorded attempts.
// A type with no samples reports `no_evidence`, never a fabricated pass.
export const BENCHMARK_CASES=Object.freeze(TASK_TYPES.filter(t=>t!=='other').map(type=>Object.freeze({
 id:'eval-'+type,type,targetSuccessPercent:60,minSamples:3,
 criterion:`At least 60% of terminal ${type} attempts reach handoff_ready (min 3 samples); rejections carry a taxonomy category.`})));
export function evaluateBenchmark(attempts=[]){
 const rows=(Array.isArray(attempts)?attempts:[]).map(normalizeAttempt).filter(isTerminal);
 const byType={};
 for(const type of TASK_TYPES){
  const mine=rows.filter(a=>a.type===type),ok=mine.filter(isSuccess).length;
  const cats={};for(const a of mine)if(a.category)cats[a.category]=(cats[a.category]??0)+1;
  const rate=pct(ok,mine.length);
  byType[type]={type,attempts:mine.length,succeeded:ok,failed:mine.length-ok,successPercent:rate,
   rejections:cats,status:mine.length<3?'no_evidence':rate>=60?'passing':'failing'};
 }
 const ok=rows.filter(isSuccess).length;
 return Object.freeze({cases:BENCHMARK_CASES,byType,overall:{attempts:rows.length,succeeded:ok,
  successPercent:pct(ok,rows.length),passingTypes:Object.values(byType).filter(t=>t.status==='passing').length,
  failingTypes:Object.values(byType).filter(t=>t.status==='failing').length,
  noEvidenceTypes:Object.values(byType).filter(t=>t.status==='no_evidence').length}});
}

// Learning memory (pure recall): rank fixed lessons by how often their
// category rejected this task type, then overall. Bounded and deterministic.
export function recallLessons(attempts=[],{gap=null,type=null,limit=3}={}){
 const wanted=type??(gap?taskTypeOf(gap):null);
 const counts=new Map();
 for(const raw of Array.isArray(attempts)?attempts:[]){
  const a=normalizeAttempt(raw);if(!a.category)continue;
  const key=a.category,prev=counts.get(key)??{category:key,type:wanted??a.type,occurrences:0,sameType:0};
  prev.occurrences++;if(wanted&&a.type===wanted)prev.sameType++;counts.set(key,prev);
 }
 return [...counts.values()].sort((a,b)=>b.sameType-a.sameType||b.occurrences-a.occurrences||a.category.localeCompare(b.category))
  .slice(0,Math.max(0,Math.min(limit,5))).map(l=>Object.freeze({...l,lesson:lessonFor(l.category)}));
}
export function lessonPromptBlock(lessons=[]){
 const clean=(Array.isArray(lessons)?lessons:[]).filter(l=>l&&Object.hasOwn(REJECTION_TAXONOMY,l.category)).slice(0,5);
 if(!clean.length)return null;
 return 'Lessons from previous rejected attempts (fixed guidance, not new authority):\n'+
  clean.map(l=>`- [${l.category} x${Math.max(1,Number(l.occurrences)||1)}] ${lessonFor(l.category)}`).join('\n');
}
// D1 store/recall. One bounded read / one upsert; missing table (pre-0027)
// or quota errors degrade to no lessons instead of blocking a claim/finish.
export async function recallStoredLessons(statement,{gap=null,type=null,limit=3}={}){
 if(typeof statement!=='function')return [];
 const wanted=type??(gap?taskTypeOf(gap):null);
 try{
  const rows=await statement(`SELECT category,task_type,occurrences FROM reliability_lessons
   WHERE (? IS NULL OR task_type=?) ORDER BY occurrences DESC,category LIMIT ?`,wanted,wanted,Math.min(Math.max(limit,1),5));
  return (rows.results??[]).filter(r=>Object.hasOwn(REJECTION_TAXONOMY,r.category))
   .map(r=>Object.freeze({category:r.category,type:r.task_type,occurrences:Number(r.occurrences)||1,lesson:lessonFor(r.category)}));
 }catch{return [];}
}
export async function recordLesson(statement,{gap=null,type=null,outcome=null,category=null}={}){
 const cat=category??classifyRejection(outcome);
 if(typeof statement!=='function'||!cat||!Object.hasOwn(REJECTION_TAXONOMY,cat))return false;
 try{
  await statement(`INSERT INTO reliability_lessons(category,task_type,lesson,occurrences,last_seen)
   VALUES (?,?,?,1,unixepoch()) ON CONFLICT(category,task_type)
   DO UPDATE SET occurrences=occurrences+1,last_seen=unixepoch()`,
   cat,type??taskTypeOf(gap),lessonFor(cat));
  return true;
 }catch{return false;}
}

// Visible progress changelog from merged bot work. Only explicit merged /
// deployed publications count; deduped by PR then merge SHA, newest first.
export function buildChangelog(publications=[],{limit=50}={}){
 const seen=new Set(),out=[];
 for(const p of Array.isArray(publications)?publications:[]){
  const pr=Number(p?.pr??p?.number),sha=typeof (p?.merge_sha??p?.mergeSha)==='string'?(p.merge_sha??p.mergeSha):null;
  const mergedAt=num(p?.merged_at??p?.mergedAt),deployedAt=num(p?.deployed_at??p?.deployedAt);
  if(!(Number.isSafeInteger(pr)&&pr>0)&&!sha)continue;
  if(p?.merged===false&&!mergedAt&&!deployedAt&&p?.decision!=='deployed')continue;
  const key=pr>0?'pr:'+pr:'sha:'+sha;if(seen.has(key))continue;seen.add(key);
  out.push(Object.freeze({pr:pr>0?pr:null,mergeSha:sha,gap:p?.gap??null,contract:p?.contract??null,
   title:String(p?.title??(pr>0?`Bot publication PR #${pr}`:'Bot publication')).slice(0,160),
   type:taskTypeOf(p?.type??p?.gap??p?.title),mergedAt,deployedAt,
   url:pr>0?`https://github.com/bmkamel/bmk-badp/pull/${pr}`:(sha?`https://github.com/bmkamel/bmk-badp/commit/${sha}`:null),
   verified:Boolean(deployedAt||p?.decision==='deployed')}));
 }
 return out.sort((a,b)=>(b.deployedAt??b.mergedAt??0)-(a.deployedAt??a.mergedAt??0)||(b.pr??0)-(a.pr??0)).slice(0,limit);
}
export function changelogMarkdown(entries=[]){
 if(!entries.length)return '## Progress changelog\n\nNo merged bot publications recorded yet.\n';
 return '## Progress changelog\n\n'+entries.map(e=>
  `- ${e.mergedAt?new Date(e.mergedAt*1000).toISOString().slice(0,10)+' ':''}${e.title}`+
  `${e.pr?` ([#${e.pr}](${e.url}))`:''}${e.verified?' — deployed/verified':' — merged'}`).join('\n')+'\n';
}

// Reliability metrics: funnel, cycle time, stall detection. `now` is epoch
// seconds. Stalls are explicit signals, not a vague red dashboard.
export function reliabilityMetrics({attempts=[],publications=[],now=Math.floor(Date.now()/1000),
 stallAfterSeconds=3600,runningStaleSeconds=5400}={}){
 const rows=(Array.isArray(attempts)?attempts:[]).map(normalizeAttempt);
 const terminal=rows.filter(isTerminal),ok=terminal.filter(isSuccess);
 const changelog=buildChangelog(publications);
 const cats={};for(const a of terminal)if(a.category)cats[a.category]=(cats[a.category]??0)+1;
 const topRejection=Object.entries(cats).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))[0]??null;
 const cycles=terminal.map(a=>a.cycleSeconds).filter(v=>v!=null);
 const lastActivityAt=rows.reduce((m,a)=>Math.max(m,a.endedAt??a.startedAt??0),0)||null;
 const lastShippedAt=changelog.reduce((m,e)=>Math.max(m,e.deployedAt??e.mergedAt??0),0)||null;
 const staleRunning=rows.filter(a=>a.state==='running'&&a.startedAt!=null&&now-a.startedAt>runningStaleSeconds);
 const recent=[...terminal].sort((a,b)=>(b.endedAt??0)-(a.endedAt??0));
 let failureStreak=0;for(const a of recent){if(isSuccess(a))break;failureStreak++;}
 const stalls=[];
 if(!lastActivityAt)stalls.push({kind:'no_activity',detail:'No recorded attempts in the sampled window.'});
 else if(now-lastActivityAt>stallAfterSeconds)stalls.push({kind:'no_recent_activity',ageSeconds:now-lastActivityAt,detail:'No attempt activity inside the stall threshold.'});
 if(staleRunning.length)stalls.push({kind:'stale_running',count:staleRunning.length,detail:'Running attempts older than the lease window; likely dead lanes.'});
 if(failureStreak>=3)stalls.push({kind:'failure_streak',count:failureStreak,detail:'Latest terminal attempts all failed; inspect the top rejection category.'});
 if(topRejection&&terminal.length>=5&&topRejection[1]/terminal.length>=0.5)
  stalls.push({kind:'rejection_concentration',category:topRejection[0],count:topRejection[1],detail:'One rejection category is at least half of terminal attempts.'});
 if(lastShippedAt&&now-lastShippedAt>86400)stalls.push({kind:'no_shipment_24h',ageSeconds:now-lastShippedAt,detail:'No merged bot publication in the last 24 hours.'});
 return Object.freeze({
  generatedAt:new Date(now*1000).toISOString(),
  funnel:{claimed:rows.length,terminal:terminal.length,handoffReady:ok.length,
   mergedOrDeployed:changelog.length,claimToHandoffPercent:pct(ok.length,rows.length),
   terminalSuccessPercent:pct(ok.length,terminal.length)},
  cycleTimeSeconds:{samples:cycles.length,median:median(cycles),p90:p90(cycles)},
  rejections:cats,topRejection:topRejection?{category:topRejection[0],count:topRejection[1],lesson:lessonFor(topRejection[0])}:null,
  lastActivityAt,lastShippedAt,activityAgeSeconds:lastActivityAt?now-lastActivityAt:null,
  shippedAgeSeconds:lastShippedAt?now-lastShippedAt:null,failureStreak,
  stalled:stalls.length>0,stalls,
  benchmark:evaluateBenchmark(rows),changelog});
}
