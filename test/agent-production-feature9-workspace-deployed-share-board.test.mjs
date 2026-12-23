import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/task-workspace.mjs';

test('feature9-workspace-deployed-share-board: workspaceDeployedShareBoard behaviour',()=>{
 assert.equal(typeof mod.workspaceDeployedShareBoard,'function','export workspaceDeployedShareBoard must exist');
 const b=mod.workspaceDeployedShareBoard([{deployment:{state:'verified'}},{}],'en');assert.equal(b.deployed,1);assert.equal(b.percent,50);
 assert.equal(mod.workspaceDeployedShareBoard(null,'en').percent,null);assert.match(mod.workspaceDeployedShareBoard(null,'ar').label,/[\u0600-\u06FF]/u);
});
