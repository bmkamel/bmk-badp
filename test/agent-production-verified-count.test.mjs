import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/engineering.mjs';

test('verified-count: verifiedTaskCount behaviour',()=>{
 assert.equal(typeof mod.verifiedTaskCount,'function','export verifiedTaskCount must exist');
 assert.equal(mod.verifiedTaskCount([{status:'verified'},{status:'queued'}]),1);
 assert.equal(mod.verifiedTaskCount(null),0);
});
