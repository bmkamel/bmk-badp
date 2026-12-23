import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/task-workspace.mjs';

test('feature9-workspace-pending-share-board: workspacePendingShareBoard behaviour',()=>{
 assert.equal(typeof mod.workspacePendingShareBoard,'function','export workspacePendingShareBoard must exist');
 const b=mod.workspacePendingShareBoard([{deployment:{state:'verified'}},{}],'en');assert.equal(b.pending,1);assert.equal(b.percent,50);
 assert.equal(mod.workspacePendingShareBoard(null,'en').percent,null);assert.match(mod.workspacePendingShareBoard(null,'ar').label,/[\u0600-\u06FF]/u);
});
