import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/engineering.mjs';

test('feature5-queue-risk: queueRisk behaviour',()=>{
 assert.equal(typeof mod.queueRisk,'function','export queueRisk must exist');
 assert.equal(mod.queueRisk([{status:'blocked'}],'en').verdict,'critical');assert.equal(mod.queueRisk([{status:'queued'},{status:'queued'},{status:'running'}],'en').verdict,'watch');
 assert.equal(mod.queueRisk(null,'ar').verdict,'unverified');assert.match(mod.queueRisk(null,'ar').label,/[؀-ۿ]/u);
});
