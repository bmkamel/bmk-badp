import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/task-workspace.mjs';

test('deployed-count: deployedCount behaviour',()=>{
 assert.equal(typeof mod.deployedCount,'function','export deployedCount must exist');
 assert.equal(mod.deployedCount([{deployment:{state:'verified'}},{deployment:{state:'unverified'}}]),1);
 assert.equal(mod.deployedCount(null),0);
});
