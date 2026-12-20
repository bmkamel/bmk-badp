import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-roles.mjs';

test('handoffs-to: handoffsTo behaviour',()=>{
 assert.equal(typeof mod.handoffsTo,'function','export handoffsTo must exist');
 const t=mod.roleProfiles.find(r=>r.handoff&&r.handoff!=='owner');assert.ok(mod.handoffsTo(t.handoff).includes(t.id));
 assert.deepEqual([...mod.handoffsTo('nope')],[]);
});
