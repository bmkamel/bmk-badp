import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-state.mjs';

test('feature9-office-blocked-share-board: officeBlockedShareBoard behaviour',()=>{
 assert.equal(typeof mod.officeBlockedShareBoard,'function','export officeBlockedShareBoard must exist');
 const b=mod.officeBlockedShareBoard({paused:false,assignments:[{status:'running'},{status:'blocked'}]},'en');assert.equal(b.total,2);assert.equal(b.percent,50);
 assert.equal(mod.officeBlockedShareBoard(null,'ar').percent,null);assert.match(mod.officeBlockedShareBoard(null,'ar').label,/[\u0600-\u06FF]/u);
});
