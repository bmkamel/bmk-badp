import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat.mjs';

test('feature7-prompt-length-board: promptLengthBoard behaviour',()=>{
 assert.equal(typeof mod.promptLengthBoard,'function','export promptLengthBoard must exist');
 const b=mod.promptLengthBoard(['hi','hello',42],'en');assert.equal(b.total,2);assert.equal(b.longest,5);
 assert.equal(mod.promptLengthBoard(null,'ar').longest,0);assert.match(mod.promptLengthBoard([],'ar').label,/[\u0600-\u06FF]/u);
});
