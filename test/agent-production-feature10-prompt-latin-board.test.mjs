import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat.mjs';

test('feature10-prompt-latin-board: promptLatinBoard behaviour',()=>{
 assert.equal(typeof mod.promptLatinBoard,'function','export promptLatinBoard must exist');
 const b=mod.promptLatinBoard(['hello','مرحبا'],'en');assert.equal(b.latin,1);assert.equal(b.percent,50);
 assert.equal(mod.promptLatinBoard(null,'en').percent,null);assert.match(mod.promptLatinBoard([],'ar').label,/[\\u0600-\\u06FF]/u);
});
