import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-state.mjs';

test('feature11-office-blocked-share-board: officeBlockedPercentBoard behaviour',()=>{
 assert.equal(typeof mod.officeBlockedPercentBoard,'function','export officeBlockedPercentBoard must exist');
 const b=mod.officeBlockedPercentBoard({paused:false,assignments:[{status:'running'},{status:'blocked'}]},'en');assert.equal(b.total,2);assert.equal(b.percent,50);
 assert.equal(mod.officeBlockedPercentBoard(null,'en').percent,null);assert.match(mod.officeBlockedPercentBoard(null,'ar').label,/[\\u0600-\\u06FF]/u);
});
