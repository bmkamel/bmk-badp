import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/engineering.mjs';

test('queued-count: queuedTaskCount behaviour',()=>{
 assert.equal(typeof mod.queuedTaskCount,'function','export queuedTaskCount must exist');
 assert.equal(mod.queuedTaskCount([{status:'queued'},{status:'running'},{status:'queued'}]),2);
 assert.equal(mod.queuedTaskCount(null),0);
});
