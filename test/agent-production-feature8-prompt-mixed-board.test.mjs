import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat.mjs';

test('feature8-prompt-mixed-board: promptMixedBoard behaviour',()=>{
 assert.equal(typeof mod.promptMixedBoard,'function','export promptMixedBoard must exist');
 const b=mod.promptMixedBoard(['hello مرحبا','hello'],'en');assert.equal(b.total,2);assert.equal(b.mixed,1);
 assert.equal(mod.promptMixedBoard(null,'ar').mixed,0);assert.match(mod.promptMixedBoard([],'ar').label,/[\u0600-\u06FF]/u);
});
