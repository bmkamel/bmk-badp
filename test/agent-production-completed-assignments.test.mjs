import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-state.mjs';

test('completed-assignments: completedAssignments behaviour',()=>{
 assert.equal(typeof mod.completedAssignments,'function','export completedAssignments must exist');
 assert.equal(mod.completedAssignments([{status:'completed'},{status:'running'}]).length,1);
 assert.deepEqual([...mod.completedAssignments(null)],[]);
});
