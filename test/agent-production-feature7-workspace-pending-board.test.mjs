import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/task-workspace.mjs';

test('feature7-workspace-pending-board: workspacePendingBoard behaviour',()=>{
 assert.equal(typeof mod.workspacePendingBoard,'function','export workspacePendingBoard must exist');
 const b=mod.workspacePendingBoard([{deployment:{state:'verified'}},{}],'en');assert.equal(b.total,2);assert.equal(b.pending,1);assert.equal(mod.workspacePendingBoard([{deployment:{state:'verified'}}],'en').pending,0);
 assert.equal(mod.workspacePendingBoard(null,'ar').pending,0);assert.match(mod.workspacePendingBoard(null,'ar').label,/[\u0600-\u06FF]/u);
});
