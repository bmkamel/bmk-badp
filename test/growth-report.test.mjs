import test from 'node:test';import assert from 'node:assert/strict';
import {growthReport,eventsFromEvidence,isFeatureTask} from '../src/growth-report.mjs';
const pub=(day,gap)=>({type:'bot_publication',outcome:'published',at:day,gap,taskId:gap});
test('no evidence stays unverified, never growing',()=>{
 const r=growthReport([]);
 assert.equal(r.verdict,'no_evidence');assert.equal(r.value.value,0);
 assert.equal(r.nextFocus,'collect_first_evidence');assert.equal(r.curriculum.level,1);});
test('feature and feature2 publications earn feature value',()=>{
 assert.equal(isFeatureTask('production-feature2-report-actions'),true);
 assert.equal(isFeatureTask('production-queue-stage-labels'),false);
 assert.equal(isFeatureTask('production-feature3-growth-strip'),true);
 const r=growthReport([pub('2026-12-19','production-feature-metrics-health'),
  pub('2026-12-19','production-feature2-report-actions'),
  pub('2026-12-19','production-queue-stage-labels')]);
 assert.equal(r.value.publications,3);assert.equal(r.value.value,7);});
test('sustained three days and bilingual lines',()=>{
 const r=growthReport([pub('2026-12-17','production-a'),pub('2026-12-18','production-b'),
  pub('2026-12-19','production-feature-c')],{lang:'ar'});
 assert.equal(r.growth.sustainedDays,3);assert.equal(r.verdict,'growing_daily');
 assert.match(r.lines[0],/[\u0600-\u06FF]/u);assert.match(r.label.ar,/[\u0600-\u06FF]/u);});
test('evidence rows normalise from publications and attempts',()=>{
 const events=eventsFromEvidence({
  publications:[{pr:472,gap:'production-feature-x',mergedAt:Date.parse('2026-12-19T11:21:33Z')/1000}],
  attempts:[{state:'failed',task:'production-y',started_at:Date.parse('2026-12-19T10:00:00Z')/1000},
   {state:'running',task:'production-z'}]});
 assert.equal(events.length,2);
 assert.equal(events[0].at,'2026-12-19');assert.equal(events[1].outcome,'rejected');
 const r=growthReport(events);assert.equal(r.value.value,3);});
test('weak lanes become next focus with denominators',()=>{
 const ev=Array.from({length:4},()=>({outcome:'rejected',at:'2026-12-19',lane:'office',model:'free/a',promptVersion:'v2'}));
 const r=growthReport(ev);
 assert.deepEqual(r.weakLanes,['office']);assert.equal(r.nextFocus,'coach_weak_lanes');
 assert.equal(r.scores.byLane.office.attempts,4);assert.equal(r.scores.byLane.office.publishRate,0);});
test('attempt rows and numeric DB dates never inflate publications',()=>{
 const events=eventsFromEvidence({
  publications:[{pr:490,gap:'production-feature-office-health',merged_at:Date.parse('2026-12-19T13:04:59Z')/1000}],
  attempts:[{state:'done',task:'production-feature-office-health',started_at:Date.parse('2026-12-18T10:00:00Z')/1000}]});
 assert.equal(events[0].at,'2026-12-19');
 const r=growthReport(events);
 assert.equal(r.value.publications,1);assert.equal(r.value.value,3);
 assert.equal(r.growth.sustainedDays,1);});
