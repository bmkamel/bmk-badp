import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-state.mjs';

test('blocked-assignments: blockedAssignments behaviour',()=>{
 assert.equal(typeof mod.blockedAssignments,'function','export blockedAssignments must exist');
 assert.equal(mod.blockedAssignments([{status:'blocked'},{status:'running'}]).length,1);
 assert.deepEqual([...mod.blockedAssignments(null)],[]);
});
