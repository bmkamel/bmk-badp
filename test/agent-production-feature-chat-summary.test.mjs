import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-chat.mjs';

test('feature-chat-summary: officeChatSummary behaviour',()=>{
 assert.equal(typeof mod.officeChatSummary,'function','export officeChatSummary must exist');
 const s=mod.officeChatSummary([1,2,3,4],'en');assert.equal(s.total,4);assert.equal(s.nearLimit,true);
 assert.equal(mod.officeChatSummary(null,'en').total,0);assert.match(mod.officeChatSummary([],'ar').label,/[؀-ۿ]/u);
});
