import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat.mjs';

test('feature10-prompt-short-board: promptShortBoard behaviour',()=>{
 assert.equal(typeof mod.promptShortBoard,'function','export promptShortBoard must exist');
 const b=mod.promptShortBoard(['hi','x'.repeat(30),42],'en');assert.equal(b.total,2);assert.equal(b.short,1);
 assert.equal(mod.promptShortBoard(null,'en').total,0);assert.match(mod.promptShortBoard([],'ar').label,/[\\u0600-\\u06FF]/u);
});
