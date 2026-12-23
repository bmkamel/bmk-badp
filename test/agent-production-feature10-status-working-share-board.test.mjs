import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat-page.mjs';

test('feature10-status-working-share-board: statusWorkingShareBoard behaviour',()=>{
 assert.equal(typeof mod.statusWorkingShareBoard,'function','export statusWorkingShareBoard must exist');
 const b=mod.statusWorkingShareBoard(['working','ready'],'en');assert.equal(b.working,1);assert.equal(b.percent,50);
 assert.equal(mod.statusWorkingShareBoard(null,'en').percent,null);assert.match(mod.statusWorkingShareBoard(null,'ar').label,/[\\u0600-\\u06FF]/u);
});
