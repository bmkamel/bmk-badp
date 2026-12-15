import {randomUUID,createHash} from 'node:crypto';
import {eligibleDashboardTasks,dashboardTaskContract} from './dashboard-task-engineering.mjs';
import {authorizeDashboardTask,validateDashboardAuthorization} from './engineering-authorization.mjs';
import {roleActivation} from './role-activation.mjs';
import {requiresCompanyDirector} from './company-release-manager.mjs';
import {requireLeadershipDecision} from './company-leadership.mjs';
import {competitiveKind} from './competitive-learning.mjs';
import {rankRoutes} from '../preview/route-ranking.mjs';
import {officeEvidenceKind} from './office-evidence-contract.mjs';
import {directorEvidenceKind} from './director-evidence-contract.mjs';

// Match production routing without reading provider credentials or reserving quota.
// The implementation stage still performs the authoritative atomic reservation.
export function directorCapacityAvailable(kind,routing={}){
 // These exact contracts use fixed, reviewed transforms and spend no model quota.
 // Keep them dispatchable when all provider lanes reach their daily caps; the
 // implementation still validates the exact source anchor and QA still runs.
 if(kind===officeEvidenceKind||kind===directorEvidenceKind||kind==='dashboard-quota-transparency')return true;
 const routes=['cerebras','openrouter-free','groq','workers-ai'].filter(id=>routing.configured===undefined||routing.configured.includes(id));
 return rankRoutes(routes.map(id=>[id]),{...routing,kind}).length>0;
}


// A local generation failure before implementation is recoverable on a later
// eligible cycle. Validation, QA and publication failures remain hard holds.
export function localGenerationBlock({localProfile,localResult,implementResult,qaResult,releaseResult}={}){
 return ['auto','qwen-coder-1.5b','qwen-coder-7b'].includes(localProfile)&&localResult==='failure'&&implementResult==='skipped'&&qaResult==='skipped'&&releaseResult==='skipped';
}
export const triedKindsSql="SELECT kind FROM director_assignments WHERE base_sha=? AND NOT(status='blocked' AND pr IS NULL AND (reason LIKE 'all_routes_unavailable:%' OR reason LIKE 'local_generation_failed:%') AND updated_at<=unixepoch()-900)";

// Direct self-development. The BADP director assigns one bounded task per run
// from current repository evidence, without the legacy engineering queue.
// Each stage has its own owner from the existing roster, runs in its own job,
// and one task has one branch. The director never implements or approves.
export const assignmentRoles=Object.freeze({
 director:'product-owner',
 research:'public-researcher',
 implementation:'frontend-engineer',
 qa:'quality-lead',
 // Review is the independent workspace preview director workflow on the PR head
 // (a separate local open-weight model), plus BADP CI.
 review:'scope-reviewer',
 release:'release-verifier',
});
// Scope is derived exclusively from the registered contract, never model output.
// General architecture can cover all registered direct tasks; specialists
// cover only the kinds for which their role is appropriate.
export const technicalDirectors=Object.freeze(['solution-architect','design-systems-specialist','integration-architect','reliability-architect']);
export function technicalCandidates(kind){
 const contract=dashboardTaskContract(kind);
 if(!contract||!directKind(kind))return [];
 const paths=contract.files;
 if(['dashboard-office-release-evidence','dashboard-director-evidence-query'].includes(kind))return ['reliability-architect','integration-architect','solution-architect'];
 if(kind==='dashboard-retry-visibility')return ['reliability-architect','integration-architect','solution-architect'];
 if(paths.includes('preview/engineering.mjs'))return ['integration-architect','solution-architect'];
 if(paths.length===1&&paths[0]==='preview/chat-page.mjs')return ['design-systems-specialist','solution-architect'];
 return ['solution-architect'];
}
export function selectTechnicalDirector(kind,{qualified=technicalDirectors,load={}}={}){
 const eligible=technicalCandidates(kind).filter(id=>qualified.includes(id));
 const count=id=>Number.isSafeInteger(load[id])&&load[id]>=0?load[id]:0;
 return eligible.sort((a,b)=>count(a)-count(b))[0]??null;
}
export const assignmentStatuses=Object.freeze(['assigned','implemented','qa_passed','pr_open','merged','deployed','blocked']);
// An assignment that is neither finished nor older than this holds the director.
export const activeAssignmentSeconds=3*3600;
// Verified releases per hour that may start the next cycle directly.
export const nextCycleHourlyCap=3;
// At the cap, the wait is until the cap-th newest release leaves the hour.
export function nextCyclePlan({deployedAt=[],now,cap=nextCycleHourlyCap}={}){
 const recent=deployedAt.filter(t=>Number.isFinite(t)&&t>now-3600).sort((a,b)=>b-a);
 if(recent.length<cap)return {dispatch:true,waitSeconds:0,recent:recent.length};
 return {dispatch:false,waitSeconds:Math.max(1,recent[cap-1]+3600-now+5),recent:recent.length};
}

export function assertDistinctRoster(roles=assignmentRoles){
 const ids=Object.values(roles);
 if(new Set(ids).size!==ids.length)throw Error('roles_not_distinct');
 for(const id of ids)if(!roleActivation.some(r=>r.id===id))throw Error('unknown_role:'+id);
 return true;
}

// Kinds that need the native local model, competitive evidence or a company
// director approval artifact stay with their own gated path.
export const directKind=kind=>kind!==competitiveKind&&!requiresCompanyDirector(kind);
// The director picks the highest-priority authorized task that is not excluded:
// open PRs, legacy work still in progress, and kinds already tried at this base.
export function planAssignment({opportunities,charter,base,openKinds=[],id=randomUUID(),technicalCapacity={}}={}){
 assertDistinctRoster();
 requireLeadershipDecision(assignmentRoles.director,'prioritize-intake');
 requireLeadershipDecision(assignmentRoles.director,'approve-department-work');
 if(!/^[a-f0-9]{40}$/.test(base??'')||!/^[a-f0-9-]{36}$/.test(id))throw Error('invalid_assignment_input');
 for(const opportunity of eligibleDashboardTasks(opportunities)){
  if(opportunity.base!==base||openKinds.includes(opportunity.kind)||!directKind(opportunity.kind))continue;
  const authorization=authorizeDashboardTask({kind:opportunity.kind,opportunity,charter});
  if(!authorization)continue;
  const technical=selectTechnicalDirector(opportunity.kind,technicalCapacity);
  if(!technical)continue;
  const roles=Object.freeze({...assignmentRoles,technical});
  assertDistinctRoster(roles);
  return Object.freeze({id,kind:opportunity.kind,base,branch:'badp/engineering-'+id,roles,
   allowedFiles:[...dashboardTaskContract(opportunity.kind).files],opportunity,authorization});
 }
 return null;
}

// Research re-derives the permit from the charter at the same base; a stale or
// tampered plan stops here, before any provider is called.
export function researchAssignment(plan,{charter,base}={}){
 if(!plan||plan.base!==base||!validateDashboardAuthorization({kind:plan.kind,opportunity:plan.opportunity,authorization:plan.authorization,charter,base}))throw Error('assignment_authorization_invalid');
 for(const [stage,actor] of Object.entries(assignmentRoles))if(plan.roles?.[stage]!==actor)throw Error('assignment_role_mismatch');
 assertDistinctRoster(plan.roles);
 const technical=technicalMandate(plan);
 return Object.freeze({technical,opportunity:{title:plan.opportunity.title,requirement:plan.opportunity.requirement,evidence:plan.opportunity.evidence},
  policy:{path:plan.authorization.policyPath,sha256:plan.authorization.policySha256,rule:plan.authorization.ruleId},
  goal:dashboardTaskContract(plan.kind).goal,base});
}

// The technical director's bounded contract is checked by trusted code before a
// provider is called, not taken from a model or a user-controlled role field.
export function technicalMandate(plan) {
 const actor=plan.roles?.technical;
 if(!technicalCandidates(plan.kind).includes(actor))throw Error('technical_director_out_of_scope');
 requireLeadershipDecision(actor,'set-technical-contract');
 const paths=dashboardTaskContract(plan.kind)?.files;
 if(!Array.isArray(paths)||!paths.length||JSON.stringify(plan.allowedFiles)!==JSON.stringify([...paths]))throw Error('technical_scope_mismatch');
 return Object.freeze({actor,paths:[...paths]});
}

// QA accepts only the planned files, exactly as the trusted materializer produced them.
export function checkCandidate(candidate,plan){
 if(!candidate||candidate.id!==plan.id||candidate.kind!==plan.kind||candidate.base!==plan.base)throw Error('candidate_mismatch');
 const files=Object.keys(candidate.files??{}).sort();
 if(JSON.stringify(files)!==JSON.stringify([...plan.allowedFiles].sort()))throw Error('candidate_paths_outside_assignment');
 return createHash('sha256').update(JSON.stringify(files.map(f=>[f,candidate.files[f]]))).digest('hex');
}

// The workspace director reviews with an open-weight model on a hosted runner.
// When that runner is too small, the capacity check (the step's first output,
// written by trusted code before any model runs) stops it with
// insufficient_cpu_runner_capacity, which is not a verdict. The release then
// reruns that job once, on the same head; a real rejection, a later attempt, or
// any other unsuccessful job still blocks the release.
const capacityStop=/##\[endgroup\]\n(?:\S+ )?insufficient_cpu_runner_capacity\n(?:\S+ )?##\[error\]Process completed with exit code 1\./;
export async function rerunAfterCapacityFailure({run,jobs,jobLog,rerun}){
 if(run?.run_attempt!==1||run.conclusion!=='failure'||!Array.isArray(jobs))return false;
 const unsuccessful=jobs.filter(job=>!['success','skipped'].includes(job?.conclusion));
 if(unsuccessful.length!==1||unsuccessful[0].name!=='director-approval'||unsuccessful[0].conclusion!=='failure')return false;
 const log=await jobLog(unsuccessful[0].id);
 if(typeof log!=='string'||!capacityStop.test(log.replaceAll('\r','')))return false;
 await rerun();
 return true;
}
