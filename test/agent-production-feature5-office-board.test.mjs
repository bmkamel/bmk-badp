import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-state.mjs';

test('feature5-office-board: officeBoard behaviour',()=>{
 assert.equal(typeof mod.officeBoard,'function','export officeBoard must exist');
 const b=mod.officeBoard({paused:false,assignments:[{status:'blocked'},{status:'running'}]},'en');assert.equal(b.verdict,'blocked');assert.equal(b.total,2);assert.equal(b.blocked,1);
 const m=mod.officeBoard(null,'ar');assert.equal(m.verdict,'unverified');assert.equal(m.total,0);assert.match(m.label,/[؀-ۿ]/u);
});
