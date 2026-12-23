import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat.mjs';

test('feature9-prompt-long-board: promptLongBoard behaviour',()=>{
 assert.equal(typeof mod.promptLongBoard,'function','export promptLongBoard must exist');
 const b=mod.promptLongBoard(['x'.repeat(90),'hi',42],'en');assert.equal(b.total,2);assert.equal(b.long,1);
 assert.equal(mod.promptLongBoard(null,'ar').total,0);assert.match(mod.promptLongBoard([],'ar').label,/[\u0600-\u06FF]/u);
});
