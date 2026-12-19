import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/task-workspace.mjs';

test('feature-workspace-progress: workspaceProgress behaviour',()=>{
 assert.equal(typeof mod.workspaceProgress,'function','export workspaceProgress must exist');
 const p=mod.workspaceProgress([{deployment:{state:'verified'}},{deployment:{state:'unverified'}}],'en');assert.equal(p.percent,50);assert.match(p.label,/1/u);
 assert.equal(mod.workspaceProgress([],'en').percent,null);assert.match(mod.workspaceProgress([],'en').label,/unverified/iu);
});
