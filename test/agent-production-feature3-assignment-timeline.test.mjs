import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-state.mjs';

test('feature3-assignment-timeline: assignmentTimeline behaviour',()=>{
 assert.equal(typeof mod.assignmentTimeline,'function','export assignmentTimeline must exist');
 const t=mod.assignmentTimeline([{id:'b',status:'running',started_at:20},{id:'a',status:'queued',started_at:10},{id:'c',status:'blocked'}]);assert.deepEqual(t.map(x=>x.id),['a','b','c']);
 assert.deepEqual([...mod.assignmentTimeline(null)],[]);
});
