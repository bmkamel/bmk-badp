import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/task-workspace.mjs';

test('unverified-count: unverifiedCardCount behaviour',()=>{
 assert.equal(typeof mod.unverifiedCardCount,'function','export unverifiedCardCount must exist');
 assert.equal(mod.unverifiedCardCount([{deployment:{state:'verified'}},{deployment:{state:'unverified'}},{}]),2);
 assert.equal(mod.unverifiedCardCount(null),0);
});
