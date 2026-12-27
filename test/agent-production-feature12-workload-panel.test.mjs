import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-roster.mjs';

test('feature12-workload-panel: workloadPanel behaviour',()=>{
 assert.equal(typeof mod.workloadPanel,'function','export workloadPanel must exist');
 const r=mod.officeRoster[0];assert.match(mod.workloadPanel([{role:r.id,status:'blocked'}],'en'),/<section/u);
 assert.match(mod.workloadPanel(null,'en'),/0/u);
 assert.match(mod.workloadPanel([],'ar'),/[\u0600-\u06FF]/u);
});
