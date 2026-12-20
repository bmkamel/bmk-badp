import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat.mjs';

test('is-edit-prompt: isEditPrompt behaviour',()=>{
 assert.equal(typeof mod.isEditPrompt,'function','export isEditPrompt must exist');
 assert.equal(mod.isEditPrompt('title '+String.fromCharCode(34)+'Hi'+String.fromCharCode(34)),true);
 assert.equal(mod.isEditPrompt('hello'),false);assert.equal(mod.isEditPrompt(null),false);
});
