import test from 'node:test';import assert from 'node:assert/strict';
import {capacityCeiling,adaptiveLaneCount,productionGate,MAX_PUBLISH_LANES} from '../src/free-model-budget.mjs';
import {orderForReview} from '../src/free-route-rotation.mjs';
import {lanePlan,PUBLISH_LANES,laneAdmitted} from '../src/radical-publish.mjs';
test('lanes fit free capacity: max 3, shrinking to 1',()=>{
 assert.equal(MAX_PUBLISH_LANES,3);
 assert.equal(adaptiveLaneCount(0),3);
 assert.equal(adaptiveLaneCount(0.6),2);
 assert.equal(adaptiveLaneCount(0.9),1);
 assert.equal(lanePlan(0).lanes.length,3);
 assert.equal(lanePlan(0.9).lanes.length,1);
 assert.ok(lanePlan(0).lanes.every(l=>PUBLISH_LANES.includes(l)));
 assert.equal(productionGate(0.7).propose,false);});
test('review reserve first: implement cannot burn last 35%',()=>{
 const dawn=Date.UTC(2026,11,17,0),night=Date.UTC(2026,11,17,23);
 assert.equal(capacityCeiling('review',dawn),1);
 assert.equal(capacityCeiling('implement',dawn),0.65);
 assert.equal(capacityCeiling('implement',night),0.9); // final UTC hour releases reserve, review keeps last 10%
 assert.ok(capacityCeiling('propose',night)<=0.3);});
test('review rescue after two keyed routes, still reaches keyless/local',async()=>{
 const routes=[{id:'groq'},{id:'cerebras'},{id:'ovh',keyless:true},{id:'llm7',keyless:true},{id:'local',provider:'local'}];
 const ordered=orderForReview(routes);
 assert.deepEqual(ordered.map(r=>r.id),['groq','cerebras','ovh','llm7','local']);
 const mock=async r=>{if(!r.keyless&&r.provider!=='local')throw Error('free_capacity_exhausted');return{verdict:'approve',route:r.id}};
 let out;for(const r of ordered){try{out=await mock(r);break}catch{}}
 assert.equal(out.route,'ovh');});
test('lane admission: only planned lanes spend budget, rest stand down',()=>{
 const day=Date.UTC(2026,11,17);
 const planned=lanePlan(0,day).lanes;
 assert.equal(planned.length,3);
 // Every planned lane is admitted; every other lane stands down.
 for(const l of PUBLISH_LANES)assert.equal(laneAdmitted(l,0,day),planned.includes(l));
 // Exactly MAX_PUBLISH_LANES of the 12 lanes are admitted on a given day.
 assert.equal(PUBLISH_LANES.filter(l=>laneAdmitted(l,0,day)).length,3);
 // As the day is spent, admission shrinks with the plan.
 assert.equal(PUBLISH_LANES.filter(l=>laneAdmitted(l,0.9,day)).length,1);
 // Non-lane invocations (no BADP_RESEARCH_LANE) are never gated.
 assert.equal(laneAdmitted(undefined,0,day),true);
 assert.equal(laneAdmitted('',0,day),true);});
test('lane window rotates per 30m cycle slot, all lanes within 2h',()=>{
 const t0=Date.UTC(2026,11,19,12,0);
 const windows=[0,1,2,3].map(i=>lanePlan(0,t0+i*1800000).lanes);
 for(const w of windows)assert.equal(w.length,3);
 assert.equal(new Set(windows.flat()).size,12);
 assert.notDeepEqual(windows[0],windows[1]);});
