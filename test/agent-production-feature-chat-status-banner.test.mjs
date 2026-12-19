import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat-page.mjs';

test('feature-chat-status-banner: chatStatusBanner behaviour',()=>{
 assert.equal(typeof mod.chatStatusBanner,'function','export chatStatusBanner must exist');
 assert.match(mod.chatStatusBanner('working','en'),/role="status"/u);
 assert.match(mod.chatStatusBanner('nope','en'),/unverified/iu);
 assert.match(mod.chatStatusBanner('blocked','ar'),/dir="rtl"/u);
});
