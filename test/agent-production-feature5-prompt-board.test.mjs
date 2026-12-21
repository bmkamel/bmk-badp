import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat.mjs';

test('feature5-prompt-board: promptBoard behaviour',()=>{
 assert.equal(typeof mod.promptBoard,'function','export promptBoard must exist');
 const b=mod.promptBoard(['hello','مرحبا','change the title "Hi"'],'en');assert.equal(b.total,3);assert.equal(b.arabic,1);assert.equal(b.edits,1);
 assert.equal(mod.promptBoard(null,'en').total,0);assert.match(mod.promptBoard([],'ar').label,/[؀-ۿ]/u);
});
