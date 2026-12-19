import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/development.mjs';

test('feature2-stage-progress: stageProgress behaviour',()=>{
 assert.equal(typeof mod.stageProgress,'function','export stageProgress must exist');
 assert.equal(mod.stageProgress('test','en').percent,50);assert.equal(mod.stageProgress('done','en').percent,100);
 assert.equal(mod.stageProgress('nope','en').percent,null);assert.match(mod.stageProgress('failed','ar').label,/[\u0600-\u06FF]/u);
});
