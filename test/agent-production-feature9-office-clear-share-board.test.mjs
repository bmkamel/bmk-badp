import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-state.mjs';

test('feature9-office-clear-share-board: officeClearShareBoard behaviour',()=>{
 assert.equal(typeof mod.officeClearShareBoard,'function','export officeClearShareBoard must exist');
 const b=mod.officeClearShareBoard({paused:false,assignments:[{status:'running'},{status:'blocked'}]},'en');assert.equal(b.clear,1);assert.equal(b.percent,50);
 assert.equal(mod.officeClearShareBoard(null,'ar').percent,null);assert.match(mod.officeClearShareBoard(null,'ar').label,/[\u0600-\u06FF]/u);
});
