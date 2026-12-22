import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-state.mjs';

test('feature8-office-running-board: officeRunningBoard behaviour',()=>{
 assert.equal(typeof mod.officeRunningBoard,'function','export officeRunningBoard must exist');
 const b=mod.officeRunningBoard({paused:false,assignments:[{status:'running'},{status:'blocked'}]},'en');assert.equal(b.total,2);assert.equal(b.percent,50);
 assert.equal(mod.officeRunningBoard(null,'ar').percent,null);assert.match(mod.officeRunningBoard(null,'ar').label,/[\u0600-\u06FF]/u);
});
