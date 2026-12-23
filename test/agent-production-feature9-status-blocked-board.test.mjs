import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat-page.mjs';

test('feature9-status-blocked-board: statusBlockedBoard behaviour',()=>{
 assert.equal(typeof mod.statusBlockedBoard,'function','export statusBlockedBoard must exist');
 const b=mod.statusBlockedBoard(['blocked','ready'],'en');assert.equal(b.blocked,1);assert.equal(b.percent,50);
 assert.equal(mod.statusBlockedBoard(null,'en').percent,null);assert.match(mod.statusBlockedBoard(null,'ar').label,/[\u0600-\u06FF]/u);
});
