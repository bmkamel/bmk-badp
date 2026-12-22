import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/task-workspace.mjs';

test('feature7-workspace-verified-board: workspaceVerifiedBoard behaviour',()=>{
 assert.equal(typeof mod.workspaceVerifiedBoard,'function','export workspaceVerifiedBoard must exist');
 const b=mod.workspaceVerifiedBoard([{deployment:{state:'verified'}},{}],'en');assert.equal(b.verified,1);assert.equal(b.percent,50);
 assert.equal(mod.workspaceVerifiedBoard(null,'ar').percent,null);assert.match(mod.workspaceVerifiedBoard(null,'ar').label,/[\u0600-\u06FF]/u);
});
