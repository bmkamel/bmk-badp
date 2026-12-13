import test from 'node:test';
import assert from 'node:assert/strict';
import {companyRoster} from '../src/company-roster.mjs';
import {assembleSpecialtySquad,planCompanyShift,runCompanySandboxPilot,reconcileCompanyRelease} from '../src/company-orchestration.mjs';
const revision='a'.repeat(40),requestId='release-status';
test('the company has >30 distinct, bounded specializations and no role with write access',()=>{
 const ids=new Set(companyRoster.map(r=>r.id));
 assert.equal(ids.size,companyRoster.length);
 assert.ok(ids.size>30);
 assert.ok(new Set(companyRoster.map(r=>r.team)).size>=8);
 assert.ok(companyRoster.every(r=>r.charter.length>=20&&Object.isFrozen(r)&&Object.isFrozen(r.capabilities)&&!['write','deploy','admin'].includes(r.access)));
});
test('the company routes product, research, design, build and independent QA before release evidence',()=>{
 const plan=planCompanyShift({requestId,revision,specialty:'mobile-observability'});
 const stage=id=>plan.stages.find(s=>s.id===id);
 assert.notEqual(stage('implement').team,stage('verify').team);
 assert.ok(stage('verify').dependsOn.includes('implement'));
 assert.deepEqual(stage('release-review').dependsOn,['verify']);
 assert.ok(stage('repair-triage').dependsOn.includes('observe'));
 assert.equal(plan.staffing.status,'sandbox-squad-created');
 assert.equal(plan.staffing.owner,'staffing-scout');
 assert.equal(plan.execution.claimedAssignments,0);
 assert.equal(plan.execution.modelRequests,0);
 assert.equal(plan.execution.productionAuthorized,false);
 assert.equal(plan.limits.deploy,false);
});
test('staffing fills a gap without escalating capacity, capability, scope or access',()=>{
 const withGap=specialty=>({requestId,revision,specialty});
 assert.equal(assembleSpecialtySquad(withGap('frontend')).status,'covered-by-roster');
 const known=assembleSpecialtySquad(withGap('release-provenance'));
 assert.equal(known.scope,'synthetic-prototype');
 assert.equal(known.expiresAfterHours,24);
 assert.equal(known.productionAuthorized,false);
 assert.ok(known.assigned.every(s=>s.access==='sandbox-only'));
 assert.equal(assembleSpecialtySquad({...withGap('new-specialty'),activeSquads:2}).status,'capacity-deferred');
 assert.equal(assembleSpecialtySquad({...withGap('new-specialty'),idleSlots:0}).status,'capacity-deferred');
 assert.equal(assembleSpecialtySquad(withGap('new-specialty')).scope,'public-research-only');
 assert.throws(()=>planCompanyShift({requestId,revision,discipline:'constructor'}),/invalid_company_work_order/);
 assert.throws(()=>assembleSpecialtySquad(withGap('../admin')),/invalid_staffing_request/);
});

test('sandbox squad actually checks boundary cases without treating green CI as a deployed release',()=>{
 const plan=planCompanyShift({requestId,revision,specialty:'mobile-observability'});
 const result=runCompanySandboxPilot(plan);
 assert.equal(result.status,'passed');
 assert.equal(result.independentCases,3);
 assert.equal(result.productionAuthorized,false);
 assert.equal(result.modelRequests,0);
 assert.throws(()=>runCompanySandboxPilot({...plan,staffing:{...plan.staffing,productionAuthorized:true}}),/invalid_company_sandbox_plan/);
 assert.throws(()=>reconcileCompanyRelease({testedSha:revision,mergeSha:'unknown',servedSha:revision,exactPrCIPassed:true}));
});
