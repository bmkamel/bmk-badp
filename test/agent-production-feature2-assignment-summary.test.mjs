import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-state.mjs';

test('feature2-assignment-summary: assignmentSummary behaviour',()=>{
 assert.equal(typeof mod.assignmentSummary,'function','export assignmentSummary must exist');
 const s=mod.assignmentSummary({assignments:[{status:'running'},{status:'blocked'},{status:'completed'}]},'en');assert.equal(s.total,3);assert.equal(s.blocked,1);
 assert.match(mod.assignmentSummary(null,'en').label,/unverified/iu);assert.match(mod.assignmentSummary(null,'ar').label,/[\u0600-\u06FF]/u);
});
