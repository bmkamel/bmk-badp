import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-state.mjs';

test('feature6-office-attention-board: officeAttentionBoard behaviour',()=>{
 assert.equal(typeof mod.officeAttentionBoard,'function','export officeAttentionBoard must exist');
 const b=mod.officeAttentionBoard({paused:false,assignments:[{status:'blocked'},{status:'running'}]},'en');assert.equal(b.blocked,1);assert.equal(b.running,1);assert.equal(b.attention,true);
 const m=mod.officeAttentionBoard(null,'ar');assert.equal(m.verdict,'unverified');assert.equal(m.attention,false);assert.match(m.label,/[\u0600-\u06FF]/u);
});
