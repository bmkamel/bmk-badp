// BADP growth report wiring (2026-12-19): the learning loop, curriculum,
// daily value target and self-review existed as pure adapters but nothing
// composed them into one evidence report the platform/owner can read.
// This module composes them from attempt/publication events only.
// Honest by construction: no events -> no_evidence, feature value counts
// feature and feature2 tasks, sustained means >=3 publication days.
import {dailyGrowth,scoreboard,curriculumLevel,dailyValue,selfReview} from './learning-loop.mjs';

const rows=(events)=>(Array.isArray(events)?events:[]).filter(e=>e&&typeof e==='object');
const dayOf=(v)=>Number.isFinite(Number(v))&&Number(v)>1e8
 ?new Date(Number(v)*(Number(v)>1e11?1:1000)).toISOString().slice(0,10)
 :String(v??'').slice(0,10);
export const isFeatureTask=(id)=>/feature\d*-/u.test(String(id??''));
// Normalise bot_publications / agent_activity rows into learning events.
export function eventsFromEvidence({publications=[],attempts=[]}={}){
 const pubs=rows(publications).map(p=>Object.freeze({
  type:'bot_publication',outcome:'published',
  at:dayOf(p.mergedAt??p.merged_at??p.at),
  gap:p.gap??null,taskId:p.gap??p.taskId??null,pr:p.pr??null}));
 const tries=rows(attempts)
  .filter(a=>a.state==='done'||a.state==='failed')
  .map(a=>Object.freeze({
   outcome:a.state==='done'?'published':'rejected',
   at:dayOf(a.started_at??a.at),
   lane:a.lane??'unknown',model:a.model??'unknown',
   promptVersion:a.promptVersion??'unknown',taskId:a.task??null,
   category:a.category??null}));
 return Object.freeze([...pubs,...tries]);
}
export function growthReport(events=[],{lang='en'}={}){
 const list=rows(events);
 const pubEvents=list.filter(e=>e.type==='bot_publication');
 const growth=dailyGrowth(list.map(e=>e.type!=='bot_publication'&&e.outcome==='published'
  ?{...e,outcome:'attempt_done'}:e));
 const scores=scoreboard(list);
 const curriculum=curriculumLevel({
  sustainedDays:growth.sustainedDays,
  publishRate:scores.overall.publishRate,
  attempts:scores.overall.attempts});
 // dailyValue only recognises 'feature-'; normalise feature2 ids so the
 // second feature wave earns feature value, not label value.
 const normalised=(pubEvents.length?pubEvents:list).map(e=>isFeatureTask(e.taskId??e.gap)
  ?{...e,taskId:'feature-'+String(e.taskId??e.gap)}:e);
 const value=dailyValue(normalised,{level:curriculum.level});
 const review=selfReview(list,lang);
 const weakLanes=Object.entries(scores.byLane)
  .filter(([,s])=>s.verdict==='needs_coaching').map(([k])=>k);
 const nextFocus=!list.length?'collect_first_evidence'
  :weakLanes.length?'coach_weak_lanes'
  :value.verdict!=='year_day_achieved'?'publish_feature_tasks'
  :growth.sustainedDays<3?'sustain_daily_publication'
  :'raise_curriculum_difficulty';
 const ar=lang==='ar';
 const lines=Object.freeze([
  ar?`منشورات البوت المدمجة: ${value.publications}`:`Merged bot publications: ${value.publications}`,
  value.label[ar?'ar':'en'],
  curriculum.label[ar?'ar':'en']+(ar?` — أيام مستدامة: ${growth.sustainedDays}`:` — sustained days: ${growth.sustainedDays}`),
  ar?`التركيز التالي: ${nextFocus}`:`Next focus: ${nextFocus}`,
 ]);
 return Object.freeze({
  verdict:growth.verdict,growth,scores,curriculum,value,review,
  weakLanes:Object.freeze(weakLanes),nextFocus,lines,
  label:Object.freeze({en:'Daily growth evidence',ar:'أدلة النمو اليومي'})});
}
