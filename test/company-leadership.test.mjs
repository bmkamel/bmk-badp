import test from 'node:test';
import assert from 'node:assert/strict';
import {leadership,requireLeadershipDecision} from '../src/company-leadership.mjs';
import {officeState} from '../preview/office-state.mjs';
import {technicalMandate} from '../src/director-assignment.mjs';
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
 assert.deepEqual(technicalMandate({kind,allowedFiles}),{actor:'solution-architect',paths:allowedFiles});
 assert.throws(()=>technicalMandate({kind,allowedFiles:[...allowedFiles,'.github/workflows/injected.yml']}),/technical_scope_mismatch/);
});

test('owner office lists eleven scoped mandates without inventing qualification',()=>{
 const state=officeState();
 const leaders=state.colleagues.filter(role=>role.mandate);
 assert.equal(leaders.length,11);
 assert.deepEqual(leaders.map(role=>role.qualification),Array(11).fill('not_verified'));
 assert.equal(leaders.find(role=>role.id==='solution-architect').titleAr,'المدير التقني');
 assert.equal(leaders.find(role=>role.id==='staffing-scout').mandate.reportsTo,'company-director');
});
