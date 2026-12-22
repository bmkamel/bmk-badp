import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-state.mjs';

test('feature7-office-clear-board: officeClearBoard behaviour',()=>{
 assert.equal(typeof mod.officeClearBoard,'function','export officeClearBoard must exist');
 assert.equal(mod.officeClearBoard({paused:false,assignments:[{status:'running'}]},'en').clear,true);assert.equal(mod.officeClearBoard({paused:false,assignments:[{status:'blocked'}]},'en').clear,false);
 assert.equal(mod.officeClearBoard(null,'ar').clear,false);assert.match(mod.officeClearBoard(null,'ar').label,/[\u0600-\u06FF]/u);
});
