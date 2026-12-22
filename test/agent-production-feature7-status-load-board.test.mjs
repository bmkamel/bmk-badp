import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat-page.mjs';

test('feature7-status-load-board: statusLoadBoard behaviour',()=>{
 assert.equal(typeof mod.statusLoadBoard,'function','export statusLoadBoard must exist');
 const b=mod.statusLoadBoard(['working','ready','blocked'],'en');assert.equal(b.load,2);assert.equal(b.working,1);
 assert.equal(mod.statusLoadBoard(null,'ar').load,0);assert.match(mod.statusLoadBoard([],'ar').label,/[\u0600-\u06FF]/u);
});
