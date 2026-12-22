import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/development.mjs';

test('feature7-stage-percent-board: stagePercentBoard behaviour',()=>{
 assert.equal(typeof mod.stagePercentBoard,'function','export stagePercentBoard must exist');
 const b=mod.stagePercentBoard('done','en');assert.equal(b.percent,100);assert.equal(b.complete,true);assert.equal(mod.stagePercentBoard('preview','en').complete,false);
 assert.equal(mod.stagePercentBoard(null,'en').stage,null);assert.match(mod.stagePercentBoard('test','ar').label,/[\u0600-\u06FF]/u);
});
