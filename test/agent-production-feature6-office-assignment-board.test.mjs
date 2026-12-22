import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-state.mjs';

test('feature6-office-assignment-board: officeAssignmentBoard behaviour',()=>{
 assert.equal(typeof mod.officeAssignmentBoard,'function','export officeAssignmentBoard must exist');
 const b=mod.officeAssignmentBoard({paused:false,assignments:[{status:'running'}]},'en');assert.equal(b.total,1);assert.equal(b.clear,true);assert.equal(mod.officeAssignmentBoard({paused:false,assignments:[{status:'blocked'}]},'en').clear,false);
 assert.equal(mod.officeAssignmentBoard(null,'ar').clear,false);assert.match(mod.officeAssignmentBoard(null,'ar').label,/[\u0600-\u06FF]/u);
});
