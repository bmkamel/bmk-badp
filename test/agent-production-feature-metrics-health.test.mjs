import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat-result.mjs';

test('feature-metrics-health: metricsHealth behaviour',()=>{
 assert.equal(typeof mod.metricsHealth,'function','export metricsHealth must exist');
 assert.equal(mod.metricsHealth({queued:0,running:1,paused:0,review:0,blocked:2},'en').verdict,'blocked');
 assert.equal(mod.metricsHealth(null,'en').verdict,'unverified');assert.match(mod.metricsHealth(null,'ar').label,/[؀-ۿ]/u);
 assert.match(mod.renderResult({task:{prompt:'report'},kind:'report',advice:null,metrics:{queued:0,running:0,paused:0,review:0,blocked:1}}),/blocked|متعذر/iu);
});
