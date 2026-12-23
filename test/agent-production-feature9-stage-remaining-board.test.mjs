import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/development.mjs';

test('feature9-stage-remaining-board: stageRemainingBoard behaviour',()=>{
 assert.equal(typeof mod.stageRemainingBoard,'function','export stageRemainingBoard must exist');
 const b=mod.stageRemainingBoard('test','en');assert.equal(b.percent,50);assert.equal(b.remaining,50);
 assert.equal(mod.stageRemainingBoard(null,'en').remaining,null);assert.match(mod.stageRemainingBoard('test','ar').label,/[\u0600-\u06FF]/u);
});
