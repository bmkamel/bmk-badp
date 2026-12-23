import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat-page.mjs';

test('feature8-status-working-board: statusWorkingBoard behaviour',()=>{
 assert.equal(typeof mod.statusWorkingBoard,'function','export statusWorkingBoard must exist');
 const b=mod.statusWorkingBoard(['working','blocked','ready'],'en');assert.equal(b.load,2);assert.equal(b.working,1);
 assert.equal(mod.statusWorkingBoard(null,'ar').load,0);assert.match(mod.statusWorkingBoard([],'ar').label,/[\u0600-\u06FF]/u);
});
