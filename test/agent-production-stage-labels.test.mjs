import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/task-workspace.mjs';

test('stage-labels: stageLabel behaviour',()=>{
 assert.equal(typeof mod.stageLabel,'function','export stageLabel must exist');
 for(const k of mod.taskStages){assert.ok(mod.stageLabel(k,'en').length>2);assert.match(mod.stageLabel(k,'ar'),/[\u0600-\u06FF]/u);}
 assert.equal(mod.stageLabel('nope','en'),mod.stageLabel('queued','en'));
});
