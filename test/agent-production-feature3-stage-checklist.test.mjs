import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/development.mjs';

test('feature3-stage-checklist: stageChecklist behaviour',()=>{
 assert.equal(typeof mod.stageChecklist,'function','export stageChecklist must exist');
 const c=mod.stageChecklist('test','en');assert.deepEqual(c.map(x=>x.done),[true,true,false,false]);
 assert.ok(mod.stageChecklist('failed','en').every(x=>!x.done));assert.match(mod.stageChecklist('inspect','ar')[0].label,/[\u0600-\u06FF]/u);
});
