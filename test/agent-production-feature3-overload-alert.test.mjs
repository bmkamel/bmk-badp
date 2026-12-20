import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-roster.mjs';

test('feature3-overload-alert: overloadAlert behaviour',()=>{
 assert.equal(typeof mod.overloadAlert,'function','export overloadAlert must exist');
 const a=Array.from({length:3},()=>({role:'quality-lead',status:'running'}));const r=mod.overloadAlert(a,'en');assert.deepEqual([...r.overloaded],['quality-lead']);
 assert.deepEqual([...mod.overloadAlert(null,'ar').overloaded],[]);assert.match(mod.overloadAlert(null,'ar').label,/[\u0600-\u06FF]/u);
});
