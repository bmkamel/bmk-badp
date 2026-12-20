import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat.mjs';

test('prompt-kind-label: promptKindLabel behaviour',()=>{
 assert.equal(typeof mod.promptKindLabel,'function','export promptKindLabel must exist');
 assert.ok(mod.promptKindLabel('code','en').length>2);assert.match(mod.promptKindLabel('code','ar'),/[\u0600-\u06FF]/u);
 assert.equal(mod.promptKindLabel('nope','en'),mod.promptKindLabel('general','en'));
});
