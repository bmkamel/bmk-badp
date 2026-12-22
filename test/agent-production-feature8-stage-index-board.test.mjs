import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/development.mjs';

test('feature8-stage-index-board: stageIndexBoard behaviour',()=>{
 assert.equal(typeof mod.stageIndexBoard,'function','export stageIndexBoard must exist');
 assert.equal(mod.stageIndexBoard('done','en').index,4);assert.equal(mod.stageIndexBoard('pending','en').index,0);
 assert.equal(mod.stageIndexBoard(null,'en').index,-1);assert.match(mod.stageIndexBoard('test','ar').label,/[\u0600-\u06FF]/u);
});
