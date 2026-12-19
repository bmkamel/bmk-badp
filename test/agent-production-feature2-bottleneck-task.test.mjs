import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/engineering.mjs';

test('feature2-bottleneck-task: bottleneckTask behaviour',()=>{
 assert.equal(typeof mod.bottleneckTask,'function','export bottleneckTask must exist');
 assert.equal(mod.bottleneckTask([{id:'a',status:'queued'},{id:'b',status:'blocked'}]).id,'b');
 assert.equal(mod.bottleneckTask([]),null);assert.equal(mod.bottleneckTask(null),null);
});
