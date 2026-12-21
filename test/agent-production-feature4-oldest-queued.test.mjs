import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/engineering.mjs';

test('feature4-oldest-queued: oldestQueuedTask behaviour',()=>{
 assert.equal(typeof mod.oldestQueuedTask,'function','export oldestQueuedTask must exist');
 assert.equal(mod.oldestQueuedTask([{id:'a',status:'queued',requested_at:30},{id:'b',status:'running',requested_at:1},{id:'c',status:'queued',requested_at:10}]).id,'c');
 assert.equal(mod.oldestQueuedTask([{id:'a',status:'verified'}]),null);assert.equal(mod.oldestQueuedTask(null),null);
});
