import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/task-workspace.mjs';

test('feature6-workspace-attention-board: workspaceAttentionBoard behaviour',()=>{
 assert.equal(typeof mod.workspaceAttentionBoard,'function','export workspaceAttentionBoard must exist');
 const b=mod.workspaceAttentionBoard([{deployment:{state:'verified'}},{}],'en');assert.equal(b.total,2);assert.equal(b.verified,1);assert.equal(b.unverified,1);assert.equal(b.attention,true);
 assert.equal(mod.workspaceAttentionBoard([{deployment:{state:'verified'}}],'en').attention,false);assert.match(mod.workspaceAttentionBoard(null,'ar').label,/[\u0600-\u06FF]/u);
});
