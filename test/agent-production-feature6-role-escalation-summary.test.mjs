import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-roles.mjs';

test('feature6-role-escalation-summary: roleEscalationSummary behaviour',()=>{
 assert.equal(typeof mod.roleEscalationSummary,'function','export roleEscalationSummary must exist');
 const b=mod.roleEscalationSummary(['product-owner','nope'],'en');assert.equal(b.total,2);assert.equal(b.ready,1);assert.equal(b.unverified,1);
 assert.equal(mod.roleEscalationSummary(null,'ar').total,0);assert.match(mod.roleEscalationSummary(null,'ar').label,/[\u0600-\u06FF]/u);
});
