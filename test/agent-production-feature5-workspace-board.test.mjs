import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/task-workspace.mjs';

test('feature5-workspace-board: workspaceBoard behaviour',()=>{
 assert.equal(typeof mod.workspaceBoard,'function','export workspaceBoard must exist');
 const b=mod.workspaceBoard([{deployment:{state:'verified'}},{}],'en');assert.equal(b.percent,50);assert.equal(b.verdict,'pending');
 assert.equal(mod.workspaceBoard([{deployment:{state:'verified'}}],'en').verdict,'ready');assert.equal(mod.workspaceBoard([],'ar').percent,null);assert.match(mod.workspaceBoard([],'ar').label,/[؀-ۿ]/u);
});
