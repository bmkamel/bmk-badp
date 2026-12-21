import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {productionTasks,productionPlan,productionTaskTest,productionTaskForGap,productionGap,nextProductionTask,nextProductionTasks} from '../src/production-tasks.mjs';
import {beehiveLanes} from '../src/beehive-contracts.mjs';
import {assessCandidateValue} from '../src/value-gate.mjs';

test('catalog covers every lane with concrete substantive tasks',()=>{
 const lanes=new Set(productionTasks.map(t=>t.lane));
 assert.deepEqual([...lanes].sort(),Object.keys(beehiveLanes).sort());
 assert.ok(productionTasks.length>=24);
 for(const task of productionTasks){
  assert.equal(task.path,beehiveLanes[task.lane][0]);
  assert.ok(task.objective.length>80&&task.objective.length<=600,task.id);
  assert.ok(task.acceptance.length>=2,task.id);
  assert.ok(!/data-badp-(maintenance|gap)/u.test(task.objective),task.id);
 }
 assert.equal(new Set(productionTasks.map(t=>t.id)).size,productionTasks.length);
});

test('every deterministic locked test is a behaviour test, red by assertion',()=>{
 for(const task of productionTasks){
  const locked=productionTaskTest(task);
  assert.match(locked.content,/import \* as mod from/u,task.id);
  assert.match(locked.content,/assert\.equal\(typeof mod\./u,task.id);
  assert.ok(!/readFileSync/u.test(locked.content),task.id);
  const plan=productionPlan(task);
  assert.equal(plan.lockedTest.digest,locked.digest);
  assert.equal(productionTaskForGap(productionGap(task)),task);
 }
});

test('next task self-advances once its export exists',()=>{
 const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
 const first=nextProductionTask('chat-result',read);
 assert.ok(first);
 const done=path=>read(path)+'\nexport function '+first.fn+'(){}\n';
 const second=nextProductionTask('chat-result',done);
 assert.ok(second&&second.id!==first.id);
});

test('value gate accepts a real implementation of a catalog task',()=>{
 const task=productionTasks[0];
 const patches=[{path:task.path,find:'x',replace:'export function metricsNotice(metrics,lang){return metrics?String(lang):"unverified غير متحقق";}'}];
 const gate=assessCandidateValue({patches,testContent:productionTaskTest(task).content,contract:{id:'production-'+task.id}});
 assert.equal(gate.ok,true,gate.reasons.join(';'));
});

test('successive catalog tasks are offered so a blocked head cannot deadlock a lane',()=>{
 const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
 for(const lane of ['release','engineering','development','office-chat','ui']){
  const tasks=nextProductionTasks(lane,read);
  assert.ok(tasks.length>=2,lane+' must have successive catalog tasks, got '+tasks.length);
  assert.equal(new Set(tasks.map(t=>t.id)).size,tasks.length,lane);
  assert.equal(tasks[0],nextProductionTask(lane,read),lane);
 }
 // The successive window covers the whole remaining lane catalog: lanes
 // with >4 tasks left (office-page/ui/office-chat on 2026-12-20) must offer
 // tasks beyond the first 4, or blocked heads deadlock the lane again.
 for(const lane of ['office-page','ui','office-chat']){
  assert.ok(nextProductionTasks(lane,read).length>=5,lane+' must offer >4 successive catalog tasks');
 }
 assert.deepEqual(nextProductionTasks('release',null),[]);
 assert.equal(nextProductionTasks('release',read,1).length,1);
});

test('feature6 wave renews every lane and is offered before older waves',()=>{
 const f6=productionTasks.filter(t=>t.id.startsWith('feature6-'));
 assert.equal(f6.length,24);
 for(const lane of Object.keys(beehiveLanes))
  assert.equal(f6.filter(t=>t.lane===lane).length,2,lane+' gets two feature6 tasks');
 const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
 // Exhausted lanes (roster/skills/roles had 0 remaining on 2026-12-21)
 // must offer feature6 tasks again instead of vague fallbacks.
 for(const lane of ['roster','skills','roles','office','chat']){
  const offered=nextProductionTasks(lane,read);
  assert.ok(offered.length>=2,lane);
  assert.ok(offered[0].id.startsWith('feature6-'),lane+' newest wave first, got '+offered[0].id);
 }
 // Lanes with many older tasks left also see the fresh wave first, so
 // cooldown/attempt-capped heads cannot starve the lane.
 for(const lane of ['ui','office-page','office-chat'])
  assert.ok(nextProductionTasks(lane,read)[0].id.startsWith('feature6-'),lane);
});
