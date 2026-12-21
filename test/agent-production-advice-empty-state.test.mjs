import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat-result.mjs';

test('advice-empty-state: adviceEmptyState behaviour',()=>{
 assert.equal(typeof mod.adviceEmptyState,'function','export adviceEmptyState must exist');
 assert.match(mod.adviceEmptyState('en'),/dir="ltr"/u);
 assert.match(mod.adviceEmptyState('ar'),/dir="rtl"/u);assert.match(mod.adviceEmptyState('ar'),/[\u0600-\u06FF]/u);
});
