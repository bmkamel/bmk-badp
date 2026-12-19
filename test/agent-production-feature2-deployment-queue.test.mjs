import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/task-workspace.mjs';

test('feature2-deployment-queue: deploymentQueue behaviour',()=>{
 assert.equal(typeof mod.deploymentQueue,'function','export deploymentQueue must exist');
 const q=mod.deploymentQueue([{deployment:{state:'verified'}},{}],'en');assert.equal(q.ready,1);assert.equal(q.waiting,1);
 assert.match(mod.deploymentQueue(null,'en').label,/unverified/iu);
});
