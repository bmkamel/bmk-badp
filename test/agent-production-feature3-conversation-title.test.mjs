import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat.mjs';

test('feature3-conversation-title: conversationTitle behaviour',()=>{
 assert.equal(typeof mod.conversationTitle,'function','export conversationTitle must exist');
 assert.equal(mod.conversationTitle('  build   a site  ','en'),'build a site');assert.ok(mod.conversationTitle('x'.repeat(80),'en').length<=49);
 assert.match(mod.conversationTitle('','ar'),/[\u0600-\u06FF]/u);assert.notEqual(mod.conversationTitle(null,'en'),mod.conversationTitle(null,'ar'));
});
