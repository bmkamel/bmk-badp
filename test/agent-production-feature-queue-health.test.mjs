import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/engineering.mjs';

test('feature-queue-health: queueHealth behaviour',()=>{
 assert.equal(typeof mod.queueHealth,'function','export queueHealth must exist');
 assert.equal(mod.queueHealth([{status:'blocked'}],'en').verdict,'blocked');
 assert.equal(mod.queueHealth([{status:'queued'},{status:'queued'},{status:'queued'},{status:'running'}],'en').verdict,'saturated');
 assert.equal(mod.queueHealth(null,'en').verdict,'unverified');
});
