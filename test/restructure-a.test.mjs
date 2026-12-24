import test from 'node:test';import assert from 'node:assert/strict';
import {capacityCeiling,productionGate,adaptiveLaneCount,spentRatio,freeModelCaps} from '../src/free-model-budget.mjs';
import {freeRoutes,routeOrder} from '../src/free-route-rotation.mjs';
import {productionTasks,nextProductionTasks,isFeatureTask} from '../src/production-tasks.mjs';
import {taskTier,dailyValue,isFeatureTaskId} from '../src/learning-loop.mjs';

test('spentRatio measures real budget rows, unknown is unverified',()=>{
 const caps=freeModelCaps(0.8);
 assert.equal(spentRatio([],caps),0);
 assert.equal(spentRatio(null,caps),null);
 const full=caps.map(c=>({provider:c.provider,model:c.model,requests:c.requests,tokens:0}));
 assert.equal(spentRatio(full,caps),1);
 const one=[{provider:caps[0].provider,model:caps[0].model,requests:caps[0].requests,tokens:0}];
 assert.ok(Math.abs(spentRatio(one,caps)-1/caps.length)<1e-9);
 assert.equal(productionGate(null).reason,'capacity_unverified');
 assert.equal(productionGate(null).propose,false);
 assert.equal(adaptiveLaneCount(Number.NaN),1);
});
test('capacity pacing: unknown priority least privilege, implement reserve releases late',()=>{
 const dawn=Date.UTC(2026,11,21,0),late=Date.UTC(2026,11,21,22);
 assert.equal(capacityCeiling(undefined,dawn),capacityCeiling('propose',dawn));
 assert.equal(capacityCeiling('bogus',dawn),capacityCeiling('propose',dawn));
 assert.ok(capacityCeiling('standard',dawn)>capacityCeiling('propose',dawn));
 assert.equal(capacityCeiling('implement',dawn),0.65);
 // Gradual daytime release (2026-12-21 idle-reserve gap after #575):
 // implement ceiling rises through the day, review keeps the last slice.
 assert.equal(capacityCeiling('implement',Date.UTC(2026,11,21,8)),0.74); // 2026-12-24 morning trough: steps rise from 06 UTC
 assert.equal(capacityCeiling('implement',Date.UTC(2026,11,21,12)),0.8);
 assert.equal(capacityCeiling('implement',Date.UTC(2026,11,21,16)),0.84);
 assert.equal(capacityCeiling('implement',Date.UTC(2026,11,21,19)),0.88);
 assert.equal(capacityCeiling('implement',late),0.92);
 assert.ok(capacityCeiling('implement',Date.UTC(2026,11,21,23))<capacityCeiling('review',late));
 assert.equal(capacityCeiling('review',late),1);
});
test('every routed free model has a verified budget cap and vice versa',()=>{
 const caps=freeModelCaps(0.8);
 for(const r of freeRoutes.filter(r=>r.provider!=='local'))
  assert.ok(caps.some(c=>c.provider===r.provider&&c.model===r.model),r.id+' must be budgeted');
 for(const c of caps)
  assert.ok(freeRoutes.some(r=>r.provider===c.provider&&r.model===c.model),c.provider+'/'+c.model+' must be routed');
 assert.equal(routeOrder('large').length,freeRoutes.length);
 assert.equal(routeOrder('small').length,freeRoutes.length);
 const gemini=freeRoutes.filter(r=>r.provider==='gemini');
 assert.ok(gemini.length===2&&gemini.every(r=>r.publicOnly===true));
});
test('feature5 wave: one substantive task per lane, feature tasks offered first',()=>{
 const f5=productionTasks.filter(t=>t.id.startsWith('feature5-'));
 assert.equal(f5.length,12);
 assert.equal(new Set(f5.map(t=>t.lane)).size,12);
 assert.equal(new Set(productionTasks.map(t=>t.fn)).size,productionTasks.length,'no duplicate export tasks');
 const empty=()=> '';
 for(const lane of new Set(productionTasks.map(t=>t.lane))){
  const offered=nextProductionTasks(lane,empty);
  const firstLabel=offered.findIndex(t=>!isFeatureTask(t));
  const lastFeature=offered.map((t,i)=>isFeatureTask(t)?i:-1).reduce((a,b)=>Math.max(a,b),-1);
  assert.ok(firstLabel===-1||lastFeature<firstLabel,lane+' features before labels');
 }
});
test('learning loop counts every feature wave as substantive',()=>{
 for(const id of ['feature-x','feature2-x','feature3-x','feature4-x','feature5-x','production-feature5-x'])
  assert.equal(isFeatureTaskId(id),true,id);
 assert.equal(isFeatureTaskId('status-labels'),false);
 assert.equal(taskTier({id:'feature5-team-board'}),2);
 const r=dailyValue([{outcome:'published',taskId:'production-feature5-team-board'},
  {outcome:'published',taskId:'production-status-labels'}],{level:2});
 assert.equal(r.value,4);
});
