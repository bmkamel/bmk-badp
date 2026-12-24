import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-state.mjs';

test('feature11-office-clear-share-board: officeClearPercentBoard behaviour',()=>{
 assert.equal(typeof mod.officeClearPercentBoard,'function','export officeClearPercentBoard must exist');
 const b=mod.officeClearPercentBoard({paused:false,assignments:[{status:'running'},{status:'blocked'}]},'en');assert.equal(b.clear,1);assert.equal(b.percent,50);
 assert.equal(mod.officeClearPercentBoard(null,'en').percent,null);assert.match(mod.officeClearPercentBoard(null,'ar').label,/[\\u0600-\\u06FF]/u);
});
