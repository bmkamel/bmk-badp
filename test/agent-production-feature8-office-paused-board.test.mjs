import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-state.mjs';

test('feature8-office-paused-board: officePausedBoard behaviour',()=>{
 assert.equal(typeof mod.officePausedBoard,'function','export officePausedBoard must exist');
 const b=mod.officePausedBoard({paused:true,assignments:[]},'en');assert.equal(b.paused,true);assert.equal(b.verdict,'paused');
 const m=mod.officePausedBoard(null,'ar');assert.equal(m.paused,null);assert.equal(m.verdict,'unverified');assert.match(m.label,/[\u0600-\u06FF]/u);
});
