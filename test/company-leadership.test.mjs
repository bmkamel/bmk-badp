import test from 'node:test';
import assert from 'node:assert/strict';
import {leadership,requireLeadershipDecision,departmentDecision} from '../src/company-leadership.mjs';
import {companyRoster} from '../src/company-roster.mjs';
import {officeState} from '../preview/office-state.mjs';
import {technicalMandate,technicalDirectors,selectTechnicalDirector} from '../src/director-assignment.mjs';
import {dashboardTaskContract} from '../src/dashboard-task-engineering.mjs';

test('owner-delegated leadership is scoped and uses existing roster identities',()=>{
 assert.equal(requireLeadershipDecision('company-director','select-authorized-work'),'company-director');
 assert.equal(requireLeadershipDecision('staffing-scout','open-specialist-candidate'),'staffing-scout');
 for(const [id,mandate] of Object.entries(leadership)){
  assert.ok(mandate.skills.length>=3);
  for(const action of ['merge','deploy','read-secrets','change-budget','change-access'])assert.throws(()=>requireLeadershipDecision(id,action),/not_delegated/);
 }
 assert.throws(()=>requireLeadershipDecision('staffing-scout','set-technical-contract'),/not_delegated/);
 assert.throws(()=>requireLeadershipDecision('toString','select-authorized-work'),/not_delegated/);
});

test('technical director locks allowed paths, even when the assignment is modified',()=>{
 const kind='dashboard-file-target';
 const allowedFiles=[...dashboardTaskContract(kind).files];
 assert.deepEqual(technicalMandate({kind,allowedFiles,roles:{technical:'solution-architect'}}),{actor:'solution-architect',paths:allowedFiles});
 assert.throws(()=>technicalMandate({kind,roles:{technical:'solution-architect'},allowedFiles:[...allowedFiles,'.github/workflows/injected.yml']}),/technical_scope_mismatch/);
});

test('owner office lists sixteen essential scoped mandates without inventing qualification',()=>{
 const state=officeState();
 assert.equal(state.colleagues.length,16);
 const leaders=state.colleagues.filter(role=>role.mandate);
 assert.equal(leaders.length,16);
 assert.deepEqual(leaders.map(role=>role.qualification),Array(16).fill('not_verified'));
 for(const id of ['frontend-engineer','backend-engineer','maintenance-engineer','unit-test-specialist'])
  assert.ok(!leaders.find(role=>role.id===id).mandate.actions.some(a=>/approve|merge|deploy/u.test(a)),id);
 assert.equal(leaders.find(role=>role.id==='solution-architect').titleAr,'المدير التقني');
 assert.equal(leaders.find(role=>role.id==='staffing-scout').mandate.reportsTo,'company-director');
});

test('department managers can decide local work, but shared conflicts require general coordination',()=>{
 const role=id=>companyRoster.find(r=>r.id===id);
 assert.deepEqual(departmentDecision({actor:'integration-architect',roles:[role('integration-engineer')]}),{actor:'integration-architect',decision:'department',reportTo:'solution-architect'});
 assert.throws(()=>departmentDecision({actor:'integration-architect',roles:[role('database-administrator')]}),/department_scope_mismatch/);
 assert.throws(()=>departmentDecision({actor:'integration-architect',roles:[role('integration-engineer')],coordinationRequired:true}),/not_delegated/);
 assert.equal(departmentDecision({actor:'company-director',roles:[role('integration-engineer'),role('database-administrator')],coordinationRequired:true}).decision,'cross-department');
 assert.throws(()=>departmentDecision({actor:'integration-architect',roles:[{id:'fake',team:'architecture'}]}),/invalid_department_scope/);
 assert.equal(requireLeadershipDecision('staffing-scout','appoint-qualified-specialist'),'staffing-scout');
});

test('four technical directors are scoped and workload-aware; unavailable specialists have a qualified fallback',()=>{
 assert.equal(technicalDirectors.length,4);
 for(const id of technicalDirectors)assert.equal(requireLeadershipDecision(id,'set-technical-contract'),id);
 const ui='dashboard-file-target',api='dashboard-data-freshness',recovery='dashboard-retry-visibility';
 assert.equal(selectTechnicalDirector(ui),'design-systems-specialist');
 assert.equal(selectTechnicalDirector(ui,{load:{'design-systems-specialist':3,'solution-architect':1}}),'solution-architect');
 assert.equal(selectTechnicalDirector(ui,{qualified:['solution-architect']}),'solution-architect');
 assert.equal(selectTechnicalDirector(ui,{qualified:['integration-architect']}),null);
 assert.equal(selectTechnicalDirector(api,{qualified:['integration-architect']}),'integration-architect');
 assert.equal(selectTechnicalDirector(recovery,{qualified:['reliability-architect']}),'reliability-architect');
 assert.equal(selectTechnicalDirector('unknown'),null);
 const allowedFiles=[...dashboardTaskContract(ui).files];
 assert.throws(()=>technicalMandate({kind:ui,allowedFiles,roles:{technical:'integration-architect'}}),/technical_director_out_of_scope/);
});
