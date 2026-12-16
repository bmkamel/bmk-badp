import test from 'node:test';import assert from 'node:assert/strict';
import {capacityCeiling,productionGate} from '../src/free-model-budget.mjs';
import {orderForCritical} from '../src/free-route-rotation.mjs';
import {funnelReport,renderFunnelReport} from '../src/funnel-report.mjs';
test('critical owns reserve from day start, propose capped',()=>{
 const dawn=Date.UTC(2026,11,17,0);
 assert.equal(capacityCeiling('critical',dawn),1);
 assert.ok(capacityCeiling('propose',dawn)<=0.1);
 assert.ok(capacityCeiling('standard',dawn)<=0.15);
 assert.ok(capacityCeiling('propose',Date.UTC(2026,11,17,23))<=0.3);});
test('production gate stops propose when capacity low',()=>{
 assert.equal(productionGate(0.9).criticalOnly,true);
 assert.equal(productionGate(0.9).propose,false);
 assert.equal(productionGate(0.2).propose,true);});
test('keyless/local rescue serves review when cloud exhausted (mocked)',async()=>{
 const routes=[{id:'a'},{id:'b'},{id:'c'},{id:'d'},{id:'ovh',keyless:true},{id:'local',provider:'local'}];
 const ordered=orderForCritical(routes);
 assert.deepEqual(ordered.slice(3,5).map(r=>r.id),['ovh','local']);
 // mocked providers: cloud exhausted, keyless answers review
 const mock=async r=>{if(!r.keyless&&r.provider!=='local')throw Error('free_capacity_exhausted');return {verdict:'approve',route:r.id}};
 let out;for(const r of ordered){try{out=await mock(r);break}catch{}}
 assert.equal(out.verdict,'approve');});
test('funnel report counts publications only as production',()=>{
 const r=funnelReport(['BADP_FUNNEL {"stage":"propose","status":"ok"}','{"stage":"review","status":"stopped","reason":"free_capacity_exhausted"}'],0);
 assert.equal(r.production,'zero');assert.match(renderFunnelReport(r),/0% production/);
 assert.equal(funnelReport([],2).production,'producing');});
