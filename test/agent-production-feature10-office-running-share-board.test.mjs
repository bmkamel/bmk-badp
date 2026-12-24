import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-state.mjs';

test('feature10-office-running-share-board: officeRunningShareBoard behaviour',()=>{
 assert.equal(typeof mod.officeRunningShareBoard,'function','export officeRunningShareBoard must exist');
 const b=mod.officeRunningShareBoard({paused:false,assignments:[{status:'running'},{status:'blocked'}]},'en');assert.equal(b.total,2);assert.equal(b.percent,50);
 assert.equal(mod.officeRunningShareBoard(null,'en').percent,null);assert.match(mod.officeRunningShareBoard(null,'ar').label,/[\\u0600-\\u06FF]/u);
});
