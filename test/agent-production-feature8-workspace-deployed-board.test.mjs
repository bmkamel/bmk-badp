import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/task-workspace.mjs';

test('feature8-workspace-deployed-board: workspaceDeployedBoard behaviour',()=>{
 assert.equal(typeof mod.workspaceDeployedBoard,'function','export workspaceDeployedBoard must exist');
 const b=mod.workspaceDeployedBoard([{deployment:{state:'verified'}},{}],'en');assert.equal(b.total,2);assert.equal(b.deployed,1);
 assert.equal(mod.workspaceDeployedBoard(null,'ar').total,0);assert.match(mod.workspaceDeployedBoard(null,'ar').label,/[\u0600-\u06FF]/u);
});
