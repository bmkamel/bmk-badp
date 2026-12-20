import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/engineering.mjs';

test('blocked-count: blockedTaskCount behaviour',()=>{
 assert.equal(typeof mod.blockedTaskCount,'function','export blockedTaskCount must exist');
 assert.equal(mod.blockedTaskCount([{status:'blocked'},{status:'queued'},{status:'blocked'}]),2);
 assert.equal(mod.blockedTaskCount(null),0);
});
