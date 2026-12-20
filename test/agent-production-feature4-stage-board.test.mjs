import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/task-workspace.mjs';

test('feature4-stage-board: stageBoard behaviour',()=>{
 assert.equal(typeof mod.stageBoard,'function','export stageBoard must exist');
 const b=mod.stageBoard([{stage:{key:'deployed'}},{stage:'deployed'},{stage:{key:'queued'}}],'en');assert.equal(b.length,mod.taskStages.length);assert.equal(b.find(x=>x.stage==='deployed').count,2);assert.equal(b.find(x=>x.stage==='queued').count,1);
 assert.ok(mod.stageBoard(null,'en').every(x=>x.count===0));assert.match(mod.stageBoard([],'ar')[0].label,/[؀-ۿ]/u);
});
