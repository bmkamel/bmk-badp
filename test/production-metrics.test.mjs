import test from 'node:test'; import assert from 'node:assert/strict';
import {productionMetrics,bullmqJob,playwrightMcpConfig} from '../src/production-metrics.mjs';
test('metrics honest verdicts',()=>{
 assert.equal(productionMetrics([]).verdict,'no_production');
 const m=productionMetrics([{type:'bot_publication',merged:true,at:'2026-12-19T10:00:00Z'},
  {type:'stage',stage:'propose',ok:true},{type:'stage',stage:'publish',ok:true},
  {type:'reject',reason:'capacity'}]);
 assert.equal(m.botPublications,1);assert.equal(m.publishRate,1);
 assert.equal(m.verdict,'early_evidence_not_sustained');assert.equal(m.rejects.capacity,1);});
test('oss adapters gated/pinned',()=>{
 assert.equal(bullmqJob({name:'team-cycle',lane:'office'}).ok,true);
 assert.equal(bullmqJob({}).ok,false);
 assert.equal(playwrightMcpConfig({version:'latest'}).ok,false);
 assert.equal(playwrightMcpConfig({version:'0.0.1'}).outputTrust,'untrusted');});
