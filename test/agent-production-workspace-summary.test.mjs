import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/task-workspace.mjs';

test('workspace-summary: workspaceSummary behaviour',()=>{
 assert.equal(typeof mod.workspaceSummary,'function','export workspaceSummary must exist');
 assert.deepEqual({...mod.workspaceSummary([{active:true,deployment:{state:'verified'}},{active:false,deployment:{state:'unverified'}},{active:true,deployment:{state:'unverified'}}])},{total:3,active:2,deployed:1,unverified:2});
 assert.deepEqual({...mod.workspaceSummary(null)},{total:0,active:0,deployed:0,unverified:0});
});
