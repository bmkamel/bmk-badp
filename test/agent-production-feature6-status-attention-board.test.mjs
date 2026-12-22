import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat-page.mjs';

test('feature6-status-attention-board: statusAttentionBoard behaviour',()=>{
 assert.equal(typeof mod.statusAttentionBoard,'function','export statusAttentionBoard must exist');
 assert.equal(mod.statusAttentionBoard(['blocked'],'en').attention,true);assert.equal(mod.statusAttentionBoard(['ready'],'en').attention,false);
 assert.equal(mod.statusAttentionBoard(null,'ar').attention,null);assert.match(mod.statusAttentionBoard(null,'ar').label,/[\u0600-\u06FF]/u);
});
