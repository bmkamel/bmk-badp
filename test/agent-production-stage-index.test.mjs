import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/development.mjs';

test('stage-index: developmentStageIndex behaviour',()=>{
 assert.equal(typeof mod.developmentStageIndex,'function','export developmentStageIndex must exist');
 assert.equal(mod.developmentStageIndex('pending'),0);assert.equal(mod.developmentStageIndex('done'),4);assert.equal(mod.developmentStageIndex('failed'),-1);
 assert.equal(mod.developmentStageIndex('nope'),-1);
});
