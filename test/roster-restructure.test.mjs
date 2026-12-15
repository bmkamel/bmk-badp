import test from 'node:test';import assert from 'node:assert/strict';
import {essentialRoles,essentialRoleIds,retiredRoleMap,roleStatus,resolveRole,approverPool,publisherPool,
 evaluateApproval,canPublish,hrStaffingDecision,hrPolicy,assertRosterIntegrity} from '../src/roster-restructure.mjs';
import {companyRoster} from '../src/company-roster.mjs';
test('roster partitions 44 roles into essential active and retired-merged',()=>{
 assert.equal(assertRosterIntegrity(),true);
 assert.equal(essentialRoleIds.length,16);
 assert.equal(Object.keys(retiredRoleMap).length,28);
 assert.equal(companyRoster.length,44);
 for(const r of essentialRoles){assert.equal(r.status,'active');
  assert.ok(Object.values(r.skills).every(v=>v===5));assert.ok(r.mission&&r.tasks.length&&r.authority);}
 assert.equal(roleStatus('browser-qa'),'retired-merged');
 assert.equal(resolveRole('browser-qa'),'quality-lead');
 assert.equal(resolveRole('staffing-scout'),'staffing-scout');
});
test('approval quorum: any 2 of 6 approvers, independence preserved',()=>{
 assert.equal(approverPool.length,6);assert.equal(publisherPool.length,4);
 assert.equal(evaluateApproval({approvals:['quality-lead'],implementer:'frontend-engineer',testAuthor:'unit-test-specialist'}).approved,false);
 assert.equal(evaluateApproval({approvals:['quality-lead','scope-reviewer'],implementer:'frontend-engineer',testAuthor:'unit-test-specialist'}).approved,true);
 // implementer/test-author approvals never count, duplicates never count
 assert.equal(evaluateApproval({approvals:['implementation-lead','implementation-lead'],implementer:'implementation-lead',testAuthor:'unit-test-specialist'}).approved,false);
 assert.equal(canPublish({publisher:'release-verifier',approvals:['quality-lead','company-director'],implementer:'frontend-engineer',testAuthor:'unit-test-specialist'}),true);
 assert.equal(canPublish({publisher:'frontend-engineer',approvals:['quality-lead','company-director'],implementer:'frontend-engineer',testAuthor:'unit-test-specialist'}),false);
 assert.equal(canPublish({publisher:'release-observer',approvals:['quality-lead'],implementer:'frontend-engineer',testAuthor:'unit-test-specialist'}),false);
});
test('HR hires only on demonstrated need within headcount cap',()=>{
 assert.equal(hrStaffingDecision({activeHeadcount:16,queueDepth:2}).action,'hold');
 const hire=hrStaffingDecision({activeHeadcount:16,queueDepth:hrPolicy.queueDepthThreshold});
 assert.equal(hire.action,'hire');assert.equal(hire.evidence.queueDepth,hrPolicy.queueDepthThreshold);
 assert.equal(hrStaffingDecision({activeHeadcount:16,longestBlockedMinutes:180}).action,'hire');
 assert.equal(hrStaffingDecision({activeHeadcount:hrPolicy.maxHeadcount,queueDepth:99}).action,'hold');
 const retire=hrStaffingDecision({activeHeadcount:16,idleInstances:[{id:'x',idleHours:100},{id:'y',idleHours:1}]});
 assert.equal(retire.action,'retire-idle');assert.deepEqual(retire.retire,['x']);
});
