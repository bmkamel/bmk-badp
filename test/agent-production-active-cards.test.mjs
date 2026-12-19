import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/task-workspace.mjs';

test('active-cards: activeCardCount behaviour',()=>{
 assert.equal(typeof mod.activeCardCount,'function','export activeCardCount must exist');
 assert.equal(mod.activeCardCount([{active:true},{active:false},{active:true}]),2);
 assert.equal(mod.activeCardCount(null),0);
});
