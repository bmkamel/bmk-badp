import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/task-workspace.mjs';

test('feature6-workspace-stage-board: workspaceStageBoard behaviour',()=>{
 assert.equal(typeof mod.workspaceStageBoard,'function','export workspaceStageBoard must exist');
 const b=mod.workspaceStageBoard([{deployment:{state:'verified'}},{}],'en');assert.equal(b[0].state,'verified');assert.equal(b[1].state,'unverified');assert.equal(b[1].index,1);
 assert.deepEqual([...mod.workspaceStageBoard(null,'en')],[]);assert.match(mod.workspaceStageBoard([{}],'ar')[0].label,/[\u0600-\u06FF]/u);
});
