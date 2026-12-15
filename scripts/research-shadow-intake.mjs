import {independentShadowRoutes} from '../src/free-agent-pipeline.mjs';
import {freeRoutes} from '../src/free-route-rotation.mjs';
import {beehiveLanes,generatedContractForGap} from '../src/beehive-contracts.mjs';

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
 return plans.get(gap)??generatedContractForGap(gap,{availablePaths})?.plan??null;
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
export function researchShadowPlans({base,findings,availablePaths=[]}={}){
 if(!/^[a-f0-9]{40}$/.test(base??'')||!findings||!Array.isArray(findings.proposals))return [];
 const outcomes=findings.goals?.qualificationWork?.outcomes;
 if(!Array.isArray(outcomes))return [];
 const eligible=[];
 for(const p of findings.proposals){
  if(p.decision!=='qualification_required'||p.contract)continue;
  const plan=planForGap(p.gap,availablePaths);
  if(!plan||!plan.allowedPaths.every(path=>availablePaths.includes(path)))continue;
  if(!outcomes.some(o=>o.gap===p.gap&&o.base===base&&o.state==='baseline_passed'&&o.executionAuthorized===false&&o.reviewStatus==='required'))continue;
  eligible.push({gap:p.gap,priority:Number.isFinite(p.priority)?p.priority:99,plan:structuredClone(plan)});
 }
 return eligible.sort((a,b)=>a.priority-b.priority||a.gap.localeCompare(b.gap));
}
// Detailed variant reports why no candidate was claimed, so a lane that
// finds nothing still leaves a visible office record instead of silence.
export async function claimResearchShadowDetailed(statement,{base,run,availablePaths,qualified,lane}){
 if(!/^[a-f0-9]{40}$/.test(base)||!/^\d+$/.test(run??''))throw Error('invalid_shadow_identity');
 availablePaths=researchLanePaths(lane,availablePaths);
 const roles=['company-director','product-owner','frontend-engineer','unit-test-specialist','quality-lead','scope-reviewer'];
 if(!roles.every(id=>qualified.includes(id)))return {claim:null,reason:'roles_unqualified'};
 const active=await statement("SELECT role_id FROM agent_roles WHERE qualified=1");
 const liveQualified=qualified.filter(id=>active.results.some(r=>r.role_id===id));
 if(!roles.every(id=>liveQualified.includes(id)))return {claim:null,reason:'roles_unqualified'};
 // Consider only current-revision completed research, never a stale proposal.
 const rows=await statement("SELECT findings FROM research_cycles WHERE base_sha=? AND outcome IN ('research-only','assigned','implemented','deployed') ORDER BY started DESC LIMIT 20",base);
 const candidates=new Map();
 for(const row of rows.results){
  let findings;try{findings=JSON.parse(row.findings);}catch{continue;}
  for(const p of researchShadowPlans({base,findings,availablePaths}))if(!candidates.has(p.gap))candidates.set(p.gap,p);
 }
 if(!candidates.size){
  if(!rows.results.length){
   const latest=await statement("SELECT base_sha FROM research_cycles ORDER BY started DESC LIMIT 1");
   if(latest.results[0]&&latest.results[0].base_sha!==base)return {claim:null,reason:'stale_base'};
  }
  return {claim:null,reason:'no_baseline'};
 }
 for(const item of [...candidates.values()].sort((a,b)=>a.priority-b.priority||a.gap.localeCompare(b.gap))){
  const route='shadow-'+base;
  // Reserve shared paths atomically across lanes, including overlapping
  // contracts with different gap IDs. A ready handoff also owns the path
  // on this revision until the release/rebase changes the source.
  const conflicts=[...new Set([...[...plans].filter(([gap,plan])=>gap!==item.gap&&plan.allowedPaths.some(path=>item.plan.allowedPaths.includes(path))).map(([gap])=>gap),...[...candidates.values()].filter(other=>other.gap!==item.gap&&other.plan.allowedPaths.some(path=>item.plan.allowedPaths.includes(path))).map(other=>other.gap)])];
  const conflictClause=conflicts.length?` AND NOT EXISTS(SELECT 1 FROM agent_activity WHERE role_id='company-director' AND phase='plan' AND route=? AND task IN (${conflicts.map(()=>'?').join(',')}) AND (state='done' OR (state='running' AND started_at>unixepoch()-5400)))`:'';
  const result=await statement(`INSERT INTO agent_activity(role_id,run_id,task,phase,state,route,summary)
   SELECT 'company-director',?,?,'plan','running',?,'Dispatched bounded research candidate for offline verification'
   WHERE EXISTS(SELECT 1 FROM engineering_control WHERE id=1 AND paused=0)
   AND EXISTS(SELECT 1 FROM research_proposals WHERE gap=? AND base_sha=? AND decision='qualification_required')
   AND (SELECT count(*) FROM agent_activity WHERE role_id='company-director' AND route=? AND task=?)<3
   AND NOT EXISTS(SELECT 1 FROM agent_activity WHERE role_id='company-director' AND route=? AND task=?
    AND (run_id=? OR state='done' OR state='needs_owner'
     OR (state='running' AND started_at>unixepoch()-5400)
     OR (state='failed' AND (summary IS NULL OR summary NOT IN ('retryable_capacity','retryable_qa_baseline','retryable_qa_candidate','retryable_qa_regression') OR COALESCE(ended_at,started_at)>unixepoch()-900))))
   ${conflictClause}
   RETURNING id`,run,item.gap,route,item.gap,base,route,item.gap,route,item.gap,run,...(conflicts.length?[route,...conflicts]:[]));
  if(result.results.length===1){
   const previous=await statement("SELECT summary FROM agent_activity WHERE role_id='company-director' AND phase='plan' AND route=? AND task=? AND state='failed' ORDER BY id DESC LIMIT 1",route,item.gap);
   return {claim:{...item,qualified:liveQualified,repairFeedback:qaRepairFeedback(previous.results[0]?.summary)},reason:null};
  }
 }
 const gaps=[...candidates.keys()];
 const attempts=await statement(`SELECT task,count(*) AS n,sum(state='done') AS done FROM agent_activity WHERE role_id='company-director' AND route=? AND task IN (${gaps.map(()=>'?').join(',')}) GROUP BY task`,'shadow-'+base,...gaps);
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
  !['retryable_capacity','retryable_qa_baseline','retryable_qa_candidate','retryable_qa_regression','held','handoff_ready'].includes(outcome))throw Error('invalid_shadow_outcome');
 const state=outcome==='handoff_ready'?'done':'failed';
 const result=await statement(`UPDATE agent_activity SET state=?,summary=?,ended_at=unixepoch()
  WHERE role_id='company-director' AND phase='plan' AND route=? AND task=? AND run_id=? AND state='running'
  AND NOT EXISTS(SELECT 1 FROM agent_activity newer WHERE newer.role_id='company-director'
   AND newer.phase='plan' AND newer.route=agent_activity.route AND newer.task=agent_activity.task AND newer.id>agent_activity.id)
  RETURNING id`,state,outcome,'shadow-'+base,gap,run);
 return result.results.length===1;
}
export const shadowFailureOutcome=reason=>reason==='free_capacity_exhausted'?'retryable_capacity':'held';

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
  publicationAuthorized:false,published:false,requiredNext:'native_publication_gate'});
}

 // Only trusted, fixed QA categories travel into another bounded attempt.
 // Never reuse untrusted test output as instructions, or retry a changed locked test.
const repairMessages=Object.freeze({
 retryable_qa_baseline:'The previous locked acceptance test did not fail on the unmodified base. Write a meaningful independent acceptance test for the unchanged contract.',
 retryable_qa_candidate:'The previous candidate did not pass its independently written acceptance test. Address the full unchanged contract and check the patch against its locked test.',
 retryable_qa_regression:'The previous candidate passed the acceptance test but failed the repository suite. Preserve existing behavior and compatibility.'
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

