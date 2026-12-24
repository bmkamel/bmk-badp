import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat-page.mjs';

test('feature9-status-idle-board: statusIdleBoard behaviour',()=>{
 assert.equal(typeof mod.statusIdleBoard,'function','export statusIdleBoard must exist');
 const b=mod.statusIdleBoard(['ready','working','paused'],'en');assert.equal(b.total,3);assert.equal(b.idle,1);
 assert.equal(mod.statusIdleBoard(null,'ar').total,0);assert.match(mod.statusIdleBoard([],'ar').label,/[\u0600-\u06FF]/u);
});
