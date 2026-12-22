import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/task-workspace.mjs';

test('feature8-workspace-blocked-board: workspaceBlockedBoard behaviour',()=>{
 assert.equal(typeof mod.workspaceBlockedBoard,'function','export workspaceBlockedBoard must exist');
 assert.equal(mod.workspaceBlockedBoard([{deployment:{state:'blocked'}}],'en').clear,false);assert.equal(mod.workspaceBlockedBoard([{deployment:{state:'verified'}}],'en').clear,true);
 assert.equal(mod.workspaceBlockedBoard(null,'ar').clear,null);assert.match(mod.workspaceBlockedBoard(null,'ar').label,/[\u0600-\u06FF]/u);
});
