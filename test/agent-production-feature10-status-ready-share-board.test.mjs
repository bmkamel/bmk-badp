import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat-page.mjs';

test('feature10-status-ready-share-board: statusReadyShareBoard behaviour',()=>{
 assert.equal(typeof mod.statusReadyShareBoard,'function','export statusReadyShareBoard must exist');
 const b=mod.statusReadyShareBoard(['ready','blocked'],'en');assert.equal(b.ready,1);assert.equal(b.percent,50);
 assert.equal(mod.statusReadyShareBoard(null,'en').percent,null);assert.match(mod.statusReadyShareBoard(null,'ar').label,/[\\u0600-\\u06FF]/u);
});
