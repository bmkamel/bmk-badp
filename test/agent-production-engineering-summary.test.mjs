import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/engineering.mjs';

test('engineering-summary: engineeringSummary behaviour',()=>{
 assert.equal(typeof mod.engineeringSummary,'function','export engineeringSummary must exist');
 assert.deepEqual({...mod.engineeringSummary([{status:'queued'},{status:'running'},{status:'blocked'},{status:'verified'},{status:'queued'}])},{total:5,queued:2,running:1,blocked:1,verified:1});
 assert.deepEqual({...mod.engineeringSummary(null)},{total:0,queued:0,running:0,blocked:0,verified:0});
});
