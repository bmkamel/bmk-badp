import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/task-workspace.mjs';

test('feature4-next-action: workspaceNextAction behaviour',()=>{
 assert.equal(typeof mod.workspaceNextAction,'function','export workspaceNextAction must exist');
 assert.equal(mod.workspaceNextAction([],'en').action,'unverified');assert.equal(mod.workspaceNextAction(null,'en').action,'unverified');
 assert.equal(mod.workspaceNextAction([{deployment:{state:'verified'}},{deployment:{state:'unverified'}}],'en').action,'verify');assert.equal(mod.workspaceNextAction([{deployment:{state:'verified'}}],'en').action,'ready');assert.match(mod.workspaceNextAction([{deployment:{state:'verified'}}],'ar').label,/[؀-ۿ]/u);
});
