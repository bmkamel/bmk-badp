import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-roster.mjs';

test('feature-team-workload: teamWorkload behaviour',()=>{
 assert.equal(typeof mod.teamWorkload,'function','export teamWorkload must exist');
 const r=mod.officeRoster[0];const w=mod.teamWorkload([{role:r.id,status:'blocked'},{role:r.id,status:'running'}]);assert.equal(w[0].team,r.team);assert.equal(w[0].total,2);assert.equal(w[0].blocked,1);
 assert.ok(mod.teamWorkload(null).every(x=>x.total===0));
});
