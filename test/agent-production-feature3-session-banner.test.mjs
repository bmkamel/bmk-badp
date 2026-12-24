import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat-page.mjs';

test('feature3-session-banner: sessionBanner behaviour',()=>{
 assert.equal(typeof mod.sessionBanner,'function','export sessionBanner must exist');
 assert.match(mod.sessionBanner('connected','ar'),/dir="rtl"/u);assert.match(mod.sessionBanner('connected','ar'),/[\u0600-\u06FF]/u);
 assert.match(mod.sessionBanner('weird','en'),/unverified/iu);
});
