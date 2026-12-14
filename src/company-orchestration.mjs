import {createHash} from 'node:crypto';
import {requireLeadershipDecision} from './company-leadership.mjs';
import {companyRoster} from './company-roster.mjs';

const validId=v=>typeof v==='string'&&/^[a-z][a-z0-9-]{0,47}$/u.test(v);
const sha=v=>typeof v==='string'&&/^[0-9a-f]{40}$/u.test(v);
const modes=new Set(['observe','plan','propose','verify','release-check']);
const roles=new Map(companyRoster.map(r=>[r.id,r]));
const repo='bmkamel/bmk-badp';
const checksum=parts=>createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0,20);

export const companyPolicy=Object.freeze({
 repository:repo,maximumParallel:3,monthlyBudgetIncrease:0,maximumSandboxSquads:2,
 directWrite:false,deploy:false,credentials:false,authorityOwner:'native-engineering-queue',
});

const allowedDelivery=Object.freeze({frontend:'frontend-engineer',backend:'backend-engineer',data:'data-engineer',maintenance:'maintenance-engineer'});
const specialtyTemplates=Object.freeze({
 'mobile-observability':Object.freeze(['observability','frontend','accessibility']),
 'release-provenance':Object.freeze(['evidence','provenance','release-verification']),
 'arabic-usability':Object.freeze(['localization','accessibility','qa']),
 'workflow-reliability':Object.freeze(['reliability','maintenance','test-design']),
});

function role(id){
 const r=roles.get(id);
 if(!r||!modes.has(r.access))throw Error('company_role_unavailable');
 return r;
}

export function assembleSpecialtySquad({requestId,specialty,revision,activeSquads=0,idleSlots=3}={}){
 if(!validId(requestId)||!validId(specialty)||!sha(revision)||!Number.isSafeInteger(activeSquads)||activeSquads<0||
   !Number.isSafeInteger(idleSlots)||idleSlots<0||idleSlots>companyPolicy.maximumParallel)throw Error('invalid_staffing_request');
 const owner=requireLeadershipDecision(role('staffing-scout').id,'open-specialist-candidate');
 const permanent=companyRoster.find(member=>member.capabilities.includes(specialty));
 if(permanent)return {status:'covered-by-roster',owner,specialty,assignedRole:permanent.id,spawned:false};
 if(activeSquads>=companyPolicy.maximumSandboxSquads||idleSlots<1)return {status:'capacity-deferred',owner,specialty,spawned:false};
 const known=Object.hasOwn(specialtyTemplates,specialty);
 const memberIds=known?['public-researcher','observability-engineer','scope-reviewer']:['public-researcher','solution-architect','scope-reviewer'];
 // This creates scoped assignments, not real infrastructure, credentials, or permission.
 // A novel capability may be researched, but never interpreted as an execution tool.
 return {
  status:'sandbox-squad-created',owner,id:'squad-'+checksum([requestId,specialty,revision]),specialty,scope:known?'synthetic-prototype':'public-research-only',
  assigned:memberIds.map(id=>({role:role(id).id,access:'sandbox-only'})),skills:known?[...specialtyTemplates[specialty]]:[],
  candidate:{
   id:'specialist-'+checksum([specialty]), team:'people-ops', reportsTo:owner, specialty,
   charter:known?'Build and test a synthetic specialist prototype.':'Research the capability and propose an isolated qualification fixture.',
   skills:known?[...specialtyTemplates[specialty]]:['public-research','test-design'],
   requiredExperience:['source-backed findings','repeatable isolated acceptance check'],
   status:'pending_qualification',executionAuthorized:false,
  },
  qualification:{status:'required',deployment:false,fixtureOnly:true},spawned:true,maximumParallel:idleSlots,
  expiresAfterHours:24,repositoryWrite:false,productionAuthorized:false,
 };
}

export function planCompanyShift({requestId,revision,discipline='frontend',specialty,activeSquads=0}={}){
 if(!validId(requestId)||!sha(revision)||!Object.hasOwn(allowedDelivery,discipline)||
   (specialty!==undefined&&!validId(specialty)))throw Error('invalid_company_work_order');
 const stages=[
  ['scope','product-owner',[]],
  ['research','public-researcher',['scope']],
  ['design','solution-architect',['research']],
  ['implement',allowedDelivery[discipline],['design']],
  ['test-plan','unit-test-specialist',['design']],
  ['verify','quality-lead',['implement','test-plan']],
  ['release-review','release-verifier',['verify']],
  ['approve-release','company-director',['release-review']],
  ['observe','release-observer',['approve-release']],
  ['repair-triage','maintenance-engineer',['observe']],
 ].map(([id,member,dependsOn])=>({id,member:role(member).id,team:role(member).team,access:role(member).access,dependsOn,status:'planned'}));
 const implementation=stages.find(stage=>stage.id==='implement');
 const verification=stages.find(stage=>stage.id==='verify');
 if(implementation.member===verification.member||implementation.team===verification.team||verification.access!=='verify')throw Error('independent_review_required');
 const teams=[...new Set(companyRoster.map(entry=>entry.team))].sort();
 const staffing=specialty===undefined?null:assembleSpecialtySquad({requestId,specialty,revision,activeSquads});
 return {
  orderId:'work-'+checksum([repo,revision,requestId,discipline,specialty??null]),repository:repo,revision,requestId,
  organization:{roles:companyRoster.length,teams},stages,staffing,
  execution:{plannedAssignments:stages.length,claimedAssignments:0,modelRequests:0,productionAuthorized:false},
  limits:companyPolicy,
 };
}

export function reconcileCompanyRelease({testedSha,mergeSha,servedSha,exactPrCIPassed}={}){
 if(!sha(testedSha)||!sha(mergeSha)||!sha(servedSha)||typeof exactPrCIPassed!=='boolean')throw Error('invalid_company_fixture_evidence');
 if(!exactPrCIPassed)return 'checks-not-passed';
 return servedSha===mergeSha?'deployment-verified':'checks-passed-deployment-not-current';
}

// One executable, keyless sandbox exercise for the newly assembled squad.
export function runCompanySandboxPilot(plan){
 if(plan?.staffing?.specialty!=='mobile-observability'||plan.staffing.scope!=='synthetic-prototype'||
    plan.staffing.status!=='sandbox-squad-created'||plan.staffing.productionAuthorized!==false)throw Error('invalid_company_sandbox_plan');
 const testedSha='1'.repeat(40),mergeSha='2'.repeat(40);
 const cases=[
  [true,mergeSha,'deployment-verified'],
  [true,'3'.repeat(40),'checks-passed-deployment-not-current'],
  [false,mergeSha,'checks-not-passed'],
 ].map(([exactPrCIPassed,servedSha,expected])=>({
  expected,observed:reconcileCompanyRelease({testedSha,mergeSha,servedSha,exactPrCIPassed}),
 }));
 if(cases.some(entry=>entry.observed!==entry.expected))throw Error('company_sandbox_acceptance_failed');
 return {squadId:plan.staffing.id,fixture:'deployment-signal-separation',independentCases:cases.length,cases,status:'passed',
  modelRequests:0,productionAuthorized:false};
}
