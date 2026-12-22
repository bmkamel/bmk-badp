import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat.mjs';

test('feature7-prompt-script-board: promptScriptBoard behaviour',()=>{
 assert.equal(typeof mod.promptScriptBoard,'function','export promptScriptBoard must exist');
 const b=mod.promptScriptBoard(['hello','مرحبا'],'en');assert.equal(b[0].script,'latin');assert.equal(b[1].script,'arabic');
 assert.deepEqual([...mod.promptScriptBoard(null,'en')],[]);assert.match(mod.promptScriptBoard(['hello'],'ar')[0].label,/[\u0600-\u06FF]/u);
});
