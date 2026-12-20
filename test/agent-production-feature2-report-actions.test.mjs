import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat-result.mjs';

test('feature2-report-actions: reportActions behaviour',()=>{
 assert.equal(typeof mod.reportActions,'function','export reportActions must exist');
 assert.match(mod.reportActions({queued:0,running:0,paused:0,review:0,blocked:1},'en')[0],/unblock|blocked/iu);
 assert.equal(mod.reportActions(null,'en').length,1);assert.match(mod.reportActions(null,'en')[0],/unverified/iu);
 assert.match(mod.reportActions({queued:0,running:1,paused:0,review:1,blocked:0},'ar').join(' '),/[\u0600-\u06FF]/u);
});
