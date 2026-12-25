import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/task-workspace.mjs';

test('feature11-workspace-verified-share-board: workspaceVerifiedShareBoard behaviour',()=>{
 assert.equal(typeof mod.workspaceVerifiedShareBoard,'function','export workspaceVerifiedShareBoard must exist');
 const b=mod.workspaceVerifiedShareBoard([{deployment:{state:'verified'}},{}],'en');assert.equal(b.verified,1);assert.equal(b.percent,50);
 assert.equal(mod.workspaceVerifiedShareBoard(null,'en').percent,null);assert.match(mod.workspaceVerifiedShareBoard(null,'ar').label,/[\\u0600-\\u06FF]/u);
});
