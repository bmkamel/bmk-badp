import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat.mjs';

test('feature6-prompt-edit-board: promptEditBoard behaviour',()=>{
 assert.equal(typeof mod.promptEditBoard,'function','export promptEditBoard must exist');
 const b=mod.promptEditBoard(['change the title "Hi"','hello'],'en');assert.notEqual(b[0].kind,'none');assert.equal(b[1].kind,'none');
 assert.deepEqual([...mod.promptEditBoard(null,'en')],[]);assert.match(mod.promptEditBoard(['hello'],'ar')[0].label,/[\u0600-\u06FF]/u);
});
