import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/engineering.mjs';

test('feature4-queue-next-action: queueNextAction behaviour',()=>{
 assert.equal(typeof mod.queueNextAction,'function','export queueNextAction must exist');
 assert.equal(mod.queueNextAction([{status:'queued'},{status:'blocked'}],'en').action,'unblock');assert.equal(mod.queueNextAction([{status:'queued'}],'en').action,'run');
 assert.equal(mod.queueNextAction([],'en').action,'idle');assert.equal(mod.queueNextAction(null,'en').action,'unverified');assert.match(mod.queueNextAction([],'ar').label,/[؀-ۿ]/u);
});
