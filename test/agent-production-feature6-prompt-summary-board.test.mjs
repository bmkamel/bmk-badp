import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat.mjs';

test('feature6-prompt-summary-board: promptSummaryBoard behaviour',()=>{
 assert.equal(typeof mod.promptSummaryBoard,'function','export promptSummaryBoard must exist');
 const b=mod.promptSummaryBoard(['hello','مرحبا',42],'en');assert.equal(b.total,2);assert.equal(b.arabic,1);assert.equal(b.latin,1);
 assert.equal(mod.promptSummaryBoard(null,'ar').total,0);assert.match(mod.promptSummaryBoard([],'ar').label,/[\u0600-\u06FF]/u);
});
