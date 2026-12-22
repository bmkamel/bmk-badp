import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat-page.mjs';

test('feature8-status-ready-board: statusReadyBoard behaviour',()=>{
 assert.equal(typeof mod.statusReadyBoard,'function','export statusReadyBoard must exist');
 const b=mod.statusReadyBoard(['ready','working'],'en');assert.equal(b.ready,1);assert.equal(b.percent,50);
 assert.equal(mod.statusReadyBoard(null,'ar').percent,null);assert.match(mod.statusReadyBoard(null,'ar').label,/[\u0600-\u06FF]/u);
});
