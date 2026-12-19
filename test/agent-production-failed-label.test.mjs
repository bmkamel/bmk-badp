import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/development.mjs';

test('failed-label: developmentFailedLabel behaviour',()=>{
 assert.equal(typeof mod.developmentFailedLabel,'function','export developmentFailedLabel must exist');
 assert.equal(mod.developmentFailedLabel('en'),mod.developmentStageLabel('failed','en'));
 assert.match(mod.developmentFailedLabel('ar'),/[\u0600-\u06FF]/u);
});
