import {independentShadowRoutes} from '../src/free-agent-pipeline.mjs';
import {freeRoutes} from '../src/free-route-rotation.mjs';
import {beehiveLanes,beehiveLaneNames,generatedContractForGap,maintenanceThemes,maintenanceContractForLane,maintenanceContractForGap} from '../src/beehive-contracts.mjs';
import {recallStoredLessons,recordLesson,lessonPromptBlock} from '../src/reliability.mjs';
import {productionTaskForGap,productionPlan,productionGap,nextProductionTasks} from '../src/production-tasks.mjs';

// Trusted local scope for research-originated shadow candidates. A baseline
// pass opens a preparation lane only, not authority to publish or deploy.
const plans=new Map([
 ['benchmark-security scan',{id:'research-release-check-evidence',title:'Release security check evidence',objective:'Expose recorded security check outcomes in the read-only task workspace, with an explicit unverified state when no security evidence exists.',allowedPaths:['preview/task-workspace.mjs'],acceptance:['Only explicit recorded security check results count as passed or failed.','Missing, skipped or unknown security results remain unverified.','Existing review, deployment and evidence links remain unchanged.'],risk:'low',searchTerms:['testsOf','independentReview','evidence: a.evidence']}],
 ['benchmark-version history',{id:'research-version-history',title:'Version history comparison',objective:'Add a read-only comparison of two existing preview versions without changing or deleting either original.',allowedPaths:['preview/chat-page.mjs'],acceptance:['Existing version lineage remains visible.','A comparison is explicit and preserves the original versions.','Missing versions have a clear unavailable state.'],risk:'low',searchTerms:['task.versionOf','version-of','togglePreview']}],
 ['benchmark-observability',{id:'research-observability',title:'Assignment evidence correlation',objective:'Improve read-only correlation of assignment and release evidence in the office state.',allowedPaths:['preview/office-state.mjs'],acceptance:['An assignment exposes its existing run and release evidence consistently.','Missing evidence is explicitly distinguishable from verified delivery.','No access or state mutation is added.'],risk:'low',searchTerms:['buildAssignments','const evidence =','shipped:']}],
 ['benchmark-visual edits',{id:'research-visual-edit-feedback',title:'Bounded edit feedback',objective:'Improve the feedback for bounded preview editing without widening the editor or sandbox permissions.',allowedPaths:['preview/chat-page.mjs'],acceptance:['The edit state is explicit on success and rejection.','The original preview remains unchanged.','Arabic and English labels are present.'],risk:'low',searchTerms:['workspace-edit-form','workspace-edit-status','workspace-edit-send']}]
]);
// Each automated lane owns a disjoint set of files (src/beehive-contracts.mjs),
// so up to twelve lanes can work in parallel without editing the same file.
export const researchLanes=beehiveLanes;
export function planForGap(gap,availablePaths){
 const production=productionTaskForGap(gap);
 if(production)return productionPlan(production);
 return plans.get(gap)??maintenanceContractForGap(gap)?.plan??generatedContractForGap(gap,{availablePaths})?.plan??null;
}
export function researchLaneForGap(gap){
 const plan=planForGap(gap);
 return plan?Object.keys(researchLanes).find(lane=>plan.allowedPaths.every(path=>researchLanes[lane].includes(path)))??null:null;
}
export function researchLanePaths(lane,availablePaths){
 if(lane===undefined||lane===null)return availablePaths;
 if(!Object.hasOwn(researchLanes,lane))throw Error('invalid_research_lane');
 return availablePaths.filter(path=>researchLanes[lane].includes(path));
}
export function researchShadowPlans({base,sourceBase=base,findings,availablePaths=[],changedPaths=null}={}){
 if(!/^[a-f0-9]{40}$/.test(base??'')||!findings||!Array.isArray(findings.proposals))return [];
 const outcomes=findings.goals?.qualificationWork?.outcomes;
 if(!Array.isArray(outcomes))return [];
 const eligible=[];
 for(const p of findings.proposals){
  if(p.decision!=='qualification_required'||p.contract)continue;
  const plan=planForGap(p.gap,availablePaths);
  if(!plan||!plan.allowedPaths.every(path=>availablePaths.includes(path)))continue;
  const outcome=outcomes.find(o=>o.gap===p.gap&&o.base===sourceBase&&o.state==='baseline_passed'&&o.executionAuthorized===false&&o.reviewStatus==='required');
  if(!outcome)continue;
  // A contract researched on an ancestor revision is rebased to the current
  // base only when neither its target files nor its baseline suite changed
  // since; otherwise the evidence no longer describes this revision.
  if(sourceBase!==base){
   if(!Array.isArray(changedPaths))continue;
   const guarded=[...plan.allowedPaths,...(typeof outcome.suite==='string'?['test/'+outcome.suite+'.test.mjs']:[])];
   if(guarded.some(path=>changedPaths.includes(path)))continue;
  }
  eligible.push({gap:p.gap,priority:Number.isFinite(p.priority)?p.priority:99,plan:structuredClone(plan),sourceBase});
 }
 return eligible.sort((a,b)=>a.priority-b.priority||a.gap.localeCompare(b.gap));
}
export async function claimResearchShadowDetailed(statement,{base,run,availablePaths,qualified,lane,pathsChangedSince=null,readSource=null}){
 if(!/^[a-f0-9]{40}$/.test(base)||!/^\d+$/.test(run??''))throw Error('invalid_shadow_identity');
 availablePaths=researchLanePaths(lane,availablePaths);
 const roles=['company-director','product-owner','frontend-engineer','unit-test-specialist','quality-lead','scope-reviewer'];
 if(!roles.every(id=>qualified.includes(id)))return {claim:null,reason:'roles_unqualified'};
 const active=await statement("SELECT role_id FROM agent_roles WHERE qualified=1");
 const liveQualified=qualified.filter(id=>active.results.some(r=>r.role_id===id));
 if(!roles.every(id=>liveQualified.includes(id)))return {claim:null,reason:'roles_unqualified'};
 // Latest research first, current revision preferred. A cycle from a recent
 // ancestor revision stays eligible when its contract targets are unchanged
 // (checked in researchShadowPlans), so a merge no longer idles every lane
 // until the next director cycle re-researches the new base.
 const rows=await statement("SELECT base_sha,findings FROM research_cycles WHERE outcome IN ('research-only','assigned','implemented','deployed') AND started>unixepoch()-604800 ORDER BY started DESC LIMIT 20");
 const ordered=[...rows.results].sort((a,b)=>(b.base_sha===base)-(a.base_sha===base));
 const candidates=new Map(),changedCache=new Map();
 for(const row of ordered){
  let findings;try{findings=JSON.parse(row.findings);}catch{continue;}
  let changedPaths=null;
  if(row.base_sha!==base){
   if(typeof pathsChangedSince!=='function')continue;
   if(!changedCache.has(row.base_sha)){
    try{changedCache.set(row.base_sha,await pathsChangedSince(row.base_sha));}
    catch{changedCache.set(row.base_sha,null);}
   }
   changedPaths=changedCache.get(row.base_sha);
   if(!Array.isArray(changedPaths))continue;
  }
  for(const p of researchShadowPlans({base,sourceBase:row.base_sha,findings,availablePaths,changedPaths}))
   if(!candidates.has(p.gap))candidates.set(p.gap,p);
 }
 const route='shadow-'+base;
 // Atomic reservation shared by research and maintenance claims: pause gate,
 // per-revision attempt cap, cooldown, path conflicts, and a global done
 // block so rebasing or a new round never redoes finished work.
 async function tryClaim(item,{proposalBases=null,conflicts=[],runningConflicts=[],maxAttempts=3}={}){
  const conflictClause=conflicts.length?` AND NOT EXISTS(SELECT 1 FROM agent_activity WHERE role_id='company-director' AND phase='plan' AND route=? AND task IN (${conflicts.map(()=>'?').join(',')}) AND (state='done' OR (state='running' AND started_at>unixepoch()-5400)))`:'';
  const runningClause=runningConflicts.length?` AND NOT EXISTS(SELECT 1 FROM agent_activity WHERE role_id='company-director' AND phase='plan' AND route=? AND task IN (${runningConflicts.map(()=>'?').join(',')}) AND state='running' AND started_at>unixepoch()-5400)`:'';
  const proposalClause=proposalBases?`AND EXISTS(SELECT 1 FROM research_proposals WHERE gap=? AND base_sha IN (${proposalBases.map(()=>'?').join(',')}) AND decision='qualification_required')`:'';
  const result=await statement(`INSERT INTO agent_activity(role_id,run_id,task,phase,state,route,summary)
   SELECT 'company-director',?,?,'plan','running',?,'Dispatched bounded research candidate for offline verification'
   WHERE EXISTS(SELECT 1 FROM engineering_control WHERE id=1 AND paused=0)
   ${proposalClause}
   AND (SELECT count(*) FROM agent_activity WHERE role_id='company-director' AND phase='plan' AND route=? AND task=?)<?
   AND NOT EXISTS(SELECT 1 FROM agent_activity WHERE role_id='company-director' AND phase='plan' AND task=? AND state IN ('done','needs_owner'))
   AND NOT EXISTS(SELECT 1 FROM agent_activity WHERE role_id='company-director' AND route=? AND task=?
    AND (run_id=? OR state='done' OR state='needs_owner'
     OR (state='running' AND started_at>unixepoch()-5400)
     OR (state='failed' AND (summary IS NULL OR summary NOT IN ('retryable_capacity','retryable_qa_baseline','retryable_qa_candidate','retryable_qa_regression','retryable_review_reject') OR COALESCE(ended_at,started_at)>unixepoch()-300))))
   ${conflictClause}${runningClause}
   RETURNING id`,run,item.gap,route,...(proposalBases?[item.gap,...proposalBases]:[]),route,item.gap,maxAttempts,item.gap,route,item.gap,run,...(conflicts.length?[route,...conflicts]:[]),...(runningConflicts.length?[route,...runningConflicts]:[]));
  if(result.results.length!==1)return null;
  const previous=await statement("SELECT summary FROM agent_activity WHERE role_id='company-director' AND phase='plan' AND route=? AND task=? AND state='failed' ORDER BY id DESC LIMIT 1",route,item.gap);
  const lessons=await recallStoredLessons(statement,{gap:item.gap,limit:3});
  const feedback=[qaRepairFeedback(previous.results[0]?.summary),lessonPromptBlock(lessons)].filter(Boolean).join('\n');
  return {...item,qualified:liveQualified,repairFeedback:feedback||null,lessons};
 }
 // Production catalog head must not deadlock: with the generic 3-attempt
// cap and no publish, base never changes and the same head task blocks the
// lane forever (team #199/#200 burned two attempts). Catalog tasks get 12
// bounded attempts with the same cooldown; every gate still applies.
 // Single production pipeline first (restructure 2026-12-19): a concrete
 // catalog task for this lane, with deterministic locked test, outranks
 // vague research/maintenance contracts that produced publish=0.
 if(lane&&typeof readSource==='function'){
  // Try successive catalog tasks: a head task in cooldown or at its attempt
  // cap must not push the lane into vague fallback contracts while later
  // deterministic catalog tasks in the same lane are still claimable.
  for(const task of nextProductionTasks(lane,readSource)){
   if(!availablePaths.includes(task.path))continue;
   const claim=await tryClaim({gap:productionGap(task),priority:0,plan:productionPlan(task),sourceBase:base,production:true},{maxAttempts:12});
   if(claim)return {claim,reason:null};
  }
 }
 for(const item of [...candidates.values()].sort((a,b)=>a.priority-b.priority||a.gap.localeCompare(b.gap))){
  // Reserve shared paths atomically across lanes, including overlapping
  // contracts with different gap IDs.
  const conflicts=[...new Set([...[...plans].filter(([gap,plan])=>gap!==item.gap&&plan.allowedPaths.some(path=>item.plan.allowedPaths.includes(path))).map(([gap])=>gap),...[...candidates.values()].filter(other=>other.gap!==item.gap&&other.plan.allowedPaths.some(path=>item.plan.allowedPaths.includes(path))).map(other=>other.gap)])];
  const claim=await tryClaim(item,{proposalBases:[...new Set([item.sourceBase,base])],conflicts});
  if(claim)return {claim,reason:null};
 }
 // No-idle fallback: a lane with no eligible research gap takes the next
 // unclaimed maintenance theme for its own file instead of exiting empty.
 // Themes rotate by UTC day for variety; the global done block in tryClaim
 // makes each lane+theme+round single-use, and a new round opens only after
 // every theme for the lane has finished once.
 const lanes=lane?[lane]:[]; // automated lanes always name their lane; unlaned callers keep research-only semantics
 const themes=Object.keys(maintenanceThemes);
 const rotation=Math.floor(Date.now()/86400000)%themes.length;
 const rotated=[...themes.slice(rotation),...themes.slice(0,rotation)];
 for(const laneName of lanes){
  if(!researchLanes[laneName].every(path=>availablePaths.includes(path)))continue;
  const done=await statement("SELECT count(*) AS n FROM agent_activity WHERE role_id='company-director' AND phase='plan' AND state='done' AND task LIKE ?",'maintenance-'+laneName+'-%');
  const round=Math.floor((done.results[0]?.n??0)/themes.length)+1;
  for(const theme of rotated){
   const item=maintenanceContractForLane(laneName,theme,round);
   if(!item)continue;
   const conflicts=[...new Set([...[...plans].filter(([,plan])=>plan.allowedPaths.some(path=>item.plan.allowedPaths.includes(path))).map(([gap])=>gap),...[...candidates.values()].filter(other=>other.plan.allowedPaths.some(path=>item.plan.allowedPaths.includes(path))).map(other=>other.gap)])];
   const runningConflicts=rotated.filter(t=>t!==theme).map(t=>maintenanceContractForLane(laneName,t,round).gap);
   const claim=await tryClaim({gap:item.gap,priority:99,plan:item.plan,sourceBase:base,maintenance:true},{conflicts,runningConflicts});
   if(claim)return {claim,reason:null};
  }
 }
 if(!candidates.size)return {claim:null,reason:rows.results.length&&!rows.results.some(r=>r.base_sha===base)?'stale_base':'no_baseline'};
 const gaps=[...candidates.keys()];
 const attempts=await statement(`SELECT task,count(*) AS n,sum(state='done') AS done FROM agent_activity WHERE role_id='company-director' AND phase='plan' AND task IN (${gaps.map(()=>'?').join(',')}) GROUP BY task`,...gaps);
 const exhausted=attempts.results.some(r=>Number(r.n)>=3||Number(r.done)>0);
 return {claim:null,reason:exhausted?'attempts_exhausted':'conflict'};
}
export async function claimResearchShadow(statement,input){
 return (await claimResearchShadowDetailed(statement,input)).claim;
}
 // Only a known claim can be completed. Keep a short fixed outcome, never model
 // output or secrets; a transient capacity failure may retry after 15 minutes.
export async function finishResearchShadow(statement,{base,run,gap,outcome}){
 if(!/^[a-f0-9]{40}$/.test(base??'')||!/^\d+$/.test(run??'')||!planForGap(gap)||
  !['retryable_capacity','retryable_qa_baseline','retryable_qa_candidate','retryable_qa_regression','retryable_review_reject','held','handoff_ready'].includes(outcome))throw Error('invalid_shadow_outcome');
 const state=outcome==='handoff_ready'?'done':'failed';
 const result=await statement(`UPDATE agent_activity SET state=?,summary=?,ended_at=unixepoch()
  WHERE role_id='company-director' AND phase='plan' AND route=? AND task=? AND run_id=? AND state='running'
  AND NOT EXISTS(SELECT 1 FROM agent_activity newer WHERE newer.role_id='company-director'
   AND newer.phase='plan' AND newer.route=agent_activity.route AND newer.task=agent_activity.task AND newer.id>agent_activity.id)
  RETURNING id`,state,outcome,'shadow-'+base,gap,run);
 if(result.results.length===1&&outcome!=='handoff_ready')await recordLesson(statement,{gap,outcome});
 return result.results.length===1;
}
// Production funnel fix: a transient model/provider/validation failure or a
// prompt-contract rejection must not permanently kill a gap on this base.
// Only safety/provenance failures stay held. Retryable outcomes keep the
// existing cooldown and per-base attempt cap, and every gate (locked test,
// independent review, quorum, publish) still applies on the next attempt.
const heldFailure=/secret|emergency_stop|role_withdrawn|provenance|protected|paused|invalid_shadow|missing_prepared_claim|shadow_claim_missing/u;
export const shadowFailureOutcome=reason=>heldFailure.test(String(reason??''))?'held':'retryable_capacity';

 // Release handoff is evidence only. It cannot grant repository or deployment access.
export function createResearchHandoff({base,run,gap,proposal,evidence,review,digest}={}){
 const plan=planForGap(gap);
 if(!plan||!/^\d+$/.test(run??'')||!/^[a-f0-9]{40}$/.test(base??'')||
  typeof digest!=='function'||proposal?.mode!=='shadow'||proposal.base!==base||proposal.published!==false||
  proposal.contract?.id!==plan.id||JSON.stringify(proposal.contract.allowedPaths)!==JSON.stringify(plan.allowedPaths)||
  proposal.contract.objective!==plan.objective||proposal.contract.risk!==plan.risk||
  JSON.stringify(proposal.contract.acceptance)!==JSON.stringify(plan.acceptance)||
  !Array.isArray(proposal.patches)||!proposal.patches.length||proposal.patches.some(p=>!plan.allowedPaths.includes(p.path))||
  evidence?.base!==base||evidence.contract!==plan.id||evidence.proposalDigest!==digest(JSON.stringify(proposal))||
  typeof proposal.test?.content!=='string'||proposal.test.digest!==digest(proposal.test.content)||
  evidence.testDigest!==proposal.test.digest||
  !['accepted','baseFailed','candidatePassed','suitePassed','testUnchanged'].every(k=>evidence[k]===true)||
  Object.keys(evidence.candidateDigests??{}).length!==plan.allowedPaths.length||
  !plan.allowedPaths.every(p=>/^[a-f0-9]{64}$/.test(evidence.candidateDigests?.[p]??''))||
  review?.verdict!=='approve'||review.modelReviewed!==true||review.eligibleForPublication!==true||review.published!==false||
  review.independent!==true||!independentShadowRoutes(proposal).includes(review.route)||
  !freeRoutes.some(r=>r.id===review.route&&r.provider===review.provider&&r.model===review.model))
  return null;
 return Object.freeze({status:'handoff_ready',gap,contract:plan.id,base,run,
  proposalDigest:evidence.proposalDigest,testDigest:evidence.testDigest,candidateDigests:evidence.candidateDigests,
  reviewer:{provider:review.provider,model:review.model,route:review.route},
  // Roster authority records: squad implementer/test-author are excluded
  // from approval; quality-lead (verification) + scope-reviewer (independent
  // review) form the quorum; release-verifier publishes from the pool.
  implementer:'frontend-engineer',testAuthor:'unit-test-specialist',
  approvals:['quality-lead','scope-reviewer'],publisher:'release-verifier',
  publicationAuthorized:false,published:false,requiredNext:'native_publication_gate'});
}

 // Only trusted, fixed QA categories travel into another bounded attempt.
 // Never reuse untrusted test output as instructions, or retry a changed locked test.
const repairMessages=Object.freeze({
 retryable_qa_baseline:'The previous locked acceptance test did not fail on the unmodified base. Write a meaningful independent acceptance test for the unchanged contract.',
 retryable_qa_candidate:'The previous candidate did not pass its independently written acceptance test. Address the full unchanged contract and check the patch against its locked test.',
 retryable_qa_regression:'The previous candidate passed the acceptance test but failed the repository suite. Preserve existing behavior and compatibility.',
 retryable_review_reject:'The previous candidate passed independent verification but the independent reviewer rejected it. Keep the verified behavior, address every acceptance criterion explicitly in the smallest in-scope change, and do not widen scope, weaken accessibility, Arabic RTL or security.'
});
export function qaRepairFeedback(outcome){
 return Object.hasOwn(repairMessages,outcome)?repairMessages[outcome]:null;
}
export function qaFailureOutcome({proposal,evidence,base,digest}={}){
 if(typeof digest!=='function'||proposal?.base!==base||evidence?.base!==base||
  typeof proposal?.test?.content!=='string'||proposal.test.digest!==digest(proposal.test.content)||
  evidence.proposalDigest!==digest(JSON.stringify(proposal))||evidence.testDigest!==proposal.test.digest||
  evidence.accepted!==false||evidence.testUnchanged!==true||
  !['baseFailed','candidatePassed','suitePassed'].every(k=>typeof evidence[k]==='boolean'))return 'held';
 if(!evidence.baseFailed)return 'retryable_qa_baseline';
 if(!evidence.candidatePassed)return 'retryable_qa_candidate';
 if(!evidence.suitePassed)return 'retryable_qa_regression';
 return 'held';
}




// Reviewer reasons are untrusted model output: never store or replay them as
// instructions. Classify into fixed trusted categories for the funnel log and
// the next repair attempt; only the category names travel.
const reviewCategories=Object.freeze([
 ['scope_exceeded',/scope|exceed|unrelated|out of|beyond|extra|unnecessary/iu],
 ['acceptance_incomplete',/acceptance|incomplete|missing|does not|not (?:implement|address|cover|meet)|objective/iu],
 ['accessibility_rtl',/accessib|aria|rtl|arabic|contrast|keyboard|focus/iu],
 ['security',/secur|secret|auth|permission|injection|xss|escape/iu],
 ['regression_risk',/regress|break|existing|compatib|side effect/iu],
 ['evidence_weak',/evidence|test|verif|proof|check/iu],
 ['clarity',/clarity|unclear|label|wording|confus/iu]
]);
export function reviewRejectCategories(reasons){
 const text=(Array.isArray(reasons)?reasons:[]).join(' ').slice(0,1200);
 const found=reviewCategories.filter(([,re])=>re.test(text)).map(([name])=>name);
 return Object.freeze(found.length?found:['unspecified']);
}
export function reviewOutcome({evidence,review}={}){
 if(evidence?.accepted!==true)return null;
 return review?.verdict==='approve'?'handoff_ready':'retryable_review_reject';
}
