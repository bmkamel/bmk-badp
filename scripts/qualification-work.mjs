import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {companyRoster} from '../src/company-roster.mjs';
import {researchLaneForGap} from './research-shadow-intake.mjs';
import {skillFor} from '../preview/team-skills.mjs';

// A reviewed, fixed catalog of baseline exercises. Neither research nor a
// model can supply commands, paths, credentials or execution authority.
const catalog=new Map([
 ['benchmark-version history',['frontend-engineer','browser-qa','chat-versions','Add compare and restore acceptance fixtures; edits alone do not prove restoration.']],
 ['benchmark-visual edits',['interaction-designer','unit-test-specialist','chat-versions','Extend the fixture beyond the existing bounded title edit.']],
 ['benchmark-security scan',['application-security','scope-reviewer','task-workspace','Qualify a per-release security evidence view, including unknown results.']],
 ['benchmark-observability',['observability-engineer','integration-test-specialist','virtual-office','Trace a single request through assignment, QA and verified deployment.']],
 ['benchmark-mcp',['integration-engineer','application-security','agent-protocol','Qualify actual MCP capability and permission boundaries; the agent protocol alone is not MCP.']],
 ['benchmark-code-review',['implementation-lead','scope-reviewer','pull-request-gate','Qualify independent review of positive and negative candidate changes.']],
 ['benchmark-multi-agent',['implementation-lead','quality-lead','role-activation','Qualify parallel non-overlapping work and independently checked integration.']],
 ['benchmark-sandbox',['reliability-architect','application-security','test-first-verifier','Verify isolation with negative fixtures and explicit execution limits.']],
 ['benchmark-custom domains',['platform-engineer','release-readiness-specialist','worker-deployment-recovery','Qualify a safe custom-domain deployment journey in a disposable environment.']],
 ['service-health',['observability-engineer','performance-qa','virtual-office','Qualify service health with unavailable and stale states.']],
 ['quota-transparency',['efficiency-analyst','unit-test-specialist','free-model-budget','Qualify observed quota and unknown cost presentation without exposing keys.']],
 ['benchmark-browser testing',['interaction-designer','browser-qa','native-workspace','Qualify missing real-browser journeys.']],
 ['benchmark-design system',['design-systems-specialist','accessibility-auditor','native-workspace','Qualify shared tokens and responsive layouts.']]
]);
const roster=new Set(companyRoster.map(r=>r.id));
export const qualificationWip=3;
export function planQualificationWork({proposals=[],qualified=[],previous=[],laneDiversity=false}={}){
 const available=new Set(qualified.filter(id=>roster.has(id)));
 const seen=new Map(previous.filter(p=>['baseline_passed','baseline_failed'].includes(p.state)).map(p=>[p.gap,p.state]));
 const occupied=new Set(),work=[],deferred=[];
 const ordered=[...proposals].sort((a,b)=>(a.priority??99)-(b.priority??99)||String(a.gap).localeCompare(String(b.gap)));
 // First supply one viable baseline to each distinct coding lane. Remaining
 // qualification slots follow priority. Existing same-base evidence is reused.
 if(laneDiversity){
  const lanes=new Set(),first=[];
  for(const p of ordered){
   const lane=researchLaneForGap(p.gap),entry=catalog.get(p.gap);
   if(!lane||lanes.has(lane)||seen.has(p.gap)||p.decision!=='qualification_required'||p.contract||!entry||!entry.slice(0,2).every(id=>available.has(id)))continue;
   lanes.add(lane);first.push(p);
  }
  ordered.splice(0,ordered.length,...first,...ordered.filter(p=>!first.includes(p)));
 }
 for(const p of ordered){
  if(p.decision!=='qualification_required'||p.contract)continue;
  if(seen.has(p.gap)){deferred.push({gap:p.gap,reason:seen.get(p.gap)==='baseline_passed'?'independent_fixture_required':'baseline_repair_required'});continue;}
  const entry=catalog.get(p.gap);
  if(!entry){deferred.push({gap:p.gap,reason:'reviewed_exercise_missing'});continue;}
  const [lead,reviewer,suite,next]=entry;
  if(!available.has(lead)||!available.has(reviewer)||lead===reviewer){deferred.push({gap:p.gap,reason:'staff_not_qualified'});continue;}
  if(work.some(w=>w.gap===p.gap))continue;
  if(work.length>=qualificationWip||occupied.has(lead)||occupied.has(reviewer)){deferred.push({gap:p.gap,reason:'capacity'});continue;}
  occupied.add(lead);occupied.add(reviewer);
  work.push({gap:p.gap,lead,reviewer,suite,next,acceptance:p.acceptance,practice:skillFor(lead),executionAuthorized:false});
 }
 return {work,deferred};
}
async function executeSuite(suite){
 const {stdout}=await promisify(execFile)(process.execPath,['--test','--test-reporter=tap','test/'+suite+'.test.mjs'],
  {timeout:45000,maxBuffer:1024*1024,env:{PATH:process.env.PATH,LANG:'C.UTF-8',HOME:process.env.RUNNER_TEMP??'/tmp'}});
 const passed=Number(stdout.match(/^# pass (\d+)$/m)?.[1]);
 if(!Number.isSafeInteger(passed)||passed<1||!/^# fail 0$/m.test(stdout))throw Error('baseline_failed');
 return passed;
}
export async function runQualificationWork({proposals,qualified,previous,base,activity,laneDiversity=false,execute=executeSuite}){
 if(!/^[a-f0-9]{40}$/.test(base)||typeof activity!=='function')throw Error('invalid_qualification_work');
 // Same-base passed baselines carry forward into this cycle's outcomes, so
 // lane eligibility survives repeated director cycles on one revision.
 // Passed baselines from an ancestor base are not carried: planQualificationWork
 // only sees same-base previous, so those suites re-run here (auto-refresh)
 // and produce fresh outcomes keyed to the current base.
 const carried=(previous??[]).filter(p=>p.base===base&&p.state==='baseline_passed');
 const plan=planQualificationWork({proposals,qualified,previous:(previous??[]).filter(p=>p.base===base),laneDiversity});
 const exercised=new Map();
 const outcomes=await Promise.all(plan.work.map(async item=>{
  let passed=0;
  try{
   if(!exercised.has(item.suite))exercised.set(item.suite,Promise.resolve().then(()=>execute(item.suite)));
   const n=await exercised.get(item.suite);if(Number.isSafeInteger(n)&&n>0)passed=n;
  }catch{}
  const state=passed?'baseline_passed':'baseline_failed';
  await activity(item.lead,'verify',item.gap,(passed?passed+' baseline tests passed':'Baseline failed')+' · '+base.slice(0,8)+' · reviewer required: '+item.reviewer,passed?'done':'failed');
  return {...item,base,state,passed,reviewStatus:'required',executionAuthorized:false};
 }));
 const refreshed=new Set(outcomes.map(o=>o.gap));
 return {limit:qualificationWip,outcomes:[...outcomes,...carried.filter(o=>!refreshed.has(o.gap)&&proposals.some(p=>p.gap===o.gap))],deferred:plan.deferred};
}
