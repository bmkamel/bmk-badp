import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat-page.mjs';

test('feature11-status-ready-share-board: statusReadyPercentBoard behaviour',()=>{
 assert.equal(typeof mod.statusReadyPercentBoard,'function','export statusReadyPercentBoard must exist');
 const b=mod.statusReadyPercentBoard(['ready','working'],'en');assert.equal(b.ready,1);assert.equal(b.percent,50);
 assert.equal(mod.statusReadyPercentBoard(null,'en').percent,null);assert.match(mod.statusReadyPercentBoard(null,'ar').label,/[\\u0600-\\u06FF]/u);
});
