import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/development.mjs';

test('development-stage-labels: developmentStageLabel behaviour',()=>{
 assert.equal(typeof mod.developmentStageLabel,'function','export developmentStageLabel must exist');
 for(const s of ['pending','inspect','test','preview','done','failed']){assert.ok(mod.developmentStageLabel(s,'en').length>2);assert.match(mod.developmentStageLabel(s,'ar'),/[\u0600-\u06FF]/u);}
 assert.equal(mod.developmentStageLabel('nope','en'),mod.developmentStageLabel('pending','en'));
});
