import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat-page.mjs';

test('feature5-status-board: statusBoard behaviour',()=>{
 assert.equal(typeof mod.statusBoard,'function','export statusBoard must exist');
 const h=mod.statusBoard(['working','blocked'],'en');assert.match(h,/working|Blocked/iu);assert.match(h,/<section/u);
 assert.match(mod.statusBoard([],'en'),/unverified/iu);assert.match(mod.statusBoard(['ready'],'ar'),/dir="rtl"/u);
});
