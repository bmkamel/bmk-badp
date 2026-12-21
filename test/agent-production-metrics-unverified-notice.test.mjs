import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat-result.mjs';

test('metrics-unverified-notice: metricsNotice behaviour',()=>{
 assert.equal(typeof mod.metricsNotice,'function','export metricsNotice must exist');
 assert.match(mod.metricsNotice(null,'en'),/unverified/iu);
 assert.match(mod.metricsNotice(null,'ar'),/[\u0600-\u06FF]/u);
 assert.equal(mod.metricsNotice({queued:1,running:2,paused:0,review:3,blocked:0},'en'),'');
 assert.match(mod.renderResult({task:{prompt:'report please'},kind:'report',advice:null,metrics:null}),/unverified/iu);
});
