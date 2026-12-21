import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/development.mjs';

test('feature6-stage-progress-board: stageProgressBoard behaviour',()=>{
 assert.equal(typeof mod.stageProgressBoard,'function','export stageProgressBoard must exist');
 const b=mod.stageProgressBoard('en');assert.deepEqual(b.map(x=>x.stage),['pending','inspect','test','preview','done']);assert.equal(b[4].percent,100);assert.equal(b[0].percent,0);
 assert.match(mod.stageProgressBoard('ar')[0].label,/[\u0600-\u06FF]/u);
});
