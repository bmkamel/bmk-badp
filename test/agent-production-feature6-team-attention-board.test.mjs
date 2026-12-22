import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-roster.mjs';

test('feature6-team-attention-board: teamAttentionBoard behaviour',()=>{
 assert.equal(typeof mod.teamAttentionBoard,'function','export teamAttentionBoard must exist');
 const r=mod.officeRoster[0];const b=mod.teamAttentionBoard([{role:r.id,status:'blocked'}],'en');assert.equal(b[0].team,r.team);assert.equal(b[0].attention,true);
 assert.ok(mod.teamAttentionBoard(null,'ar').every(x=>x.total===0&&x.attention===false));assert.match(mod.teamAttentionBoard(null,'ar')[0].label,/[\u0600-\u06FF]/u);
});
