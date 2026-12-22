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
 // The successive window covers the whole remaining lane catalog (capped
 // at 12), whatever that count is today: hard-coding a minimum remaining
 // count made this test fail on every candidate that completed a lane's
 // last renewal task, which blocked all publication on 2026-12-22.
 for(const lane of Object.keys(beehiveLanes)){
  const remaining=productionTasks.filter(t=>t.lane===lane&&
   !new RegExp('export\\s+(?:async\\s+)?(?:function|const|let|var)\\s+'+t.fn+'\\b','u').test(read(t.path)));
  const tasks=nextProductionTasks(lane,read);
  assert.equal(tasks.length,Math.min(12,remaining.length),lane+' offers its whole remaining catalog');
  assert.equal(new Set(tasks.map(t=>t.id)).size,tasks.length,lane);
  if(tasks.length)assert.equal(tasks[0],nextProductionTask(lane,read),lane);
 }
 assert.deepEqual(nextProductionTasks('release',null),[]);
 assert.equal(nextProductionTasks('release',read,1).length,1);
});

test('newest feature wave renews every lane and is offered before older waves',()=>{
 const wave=t=>{const m=/^feature(\d*)-/u.exec(t.id);return m?Number(m[1]||1):0;};
 const newest=Math.max(...productionTasks.map(wave));
 const fresh=productionTasks.filter(t=>wave(t)===newest);
 for(const lane of Object.keys(beehiveLanes))
  assert.equal(fresh.filter(t=>t.lane===lane).length,2,lane+' gets two newest-wave tasks');
 const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
 // Ordering invariant that stays true as waves drain: the first offered
 // task is always from the newest wave that still has remaining tasks in
 // that lane, so cooldown/attempt-capped older heads cannot starve it.
 for(const lane of Object.keys(beehiveLanes)){
  const offered=nextProductionTasks(lane,read);
  if(!offered.length)continue;
  assert.equal(wave(offered[0]),Math.max(...offered.map(wave)),lane+' newest remaining wave first, got '+offered[0].id);
 }
});
