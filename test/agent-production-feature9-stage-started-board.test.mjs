import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/development.mjs';

test('feature9-stage-started-board: stageStartedBoard behaviour',()=>{
 assert.equal(typeof mod.stageStartedBoard,'function','export stageStartedBoard must exist');
 assert.equal(mod.stageStartedBoard('test','en').started,true);assert.equal(mod.stageStartedBoard('pending','en').started,false);
 assert.equal(mod.stageStartedBoard(null,'en').stage,null);assert.match(mod.stageStartedBoard('test','ar').label,/[\u0600-\u06FF]/u);
});
