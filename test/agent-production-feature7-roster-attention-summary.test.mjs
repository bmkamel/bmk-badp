import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-roster.mjs';

test('feature7-roster-attention-summary: rosterAttentionSummary behaviour',()=>{
 assert.equal(typeof mod.rosterAttentionSummary,'function','export rosterAttentionSummary must exist');
 const r=mod.officeRoster[0];const b=mod.rosterAttentionSummary([{role:r.id,status:'blocked'}],'en');assert.equal(b.attention,1);assert.ok(b.teams>=1);
 assert.equal(mod.rosterAttentionSummary(null,'ar').attention,0);assert.match(mod.rosterAttentionSummary(null,'ar').label,/[\u0600-\u06FF]/u);
});
