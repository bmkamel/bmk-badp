import test from 'node:test';import assert from 'node:assert/strict';
import {evaluateToolCandidate,installPlan,discoveryQueue,DISCOVERY_SOURCES,toolDiscoveryLabel} from '../src/tool-discovery.mjs';
import {productionTasks} from '../src/production-tasks.mjs';
const good={name:'opencode',layer:'coding-agent',licence:'MIT',cost:'free',version:'1.2.3',stars:20000,activeMaintenance:true,headless:true,sandboxed:true};
test('permissive free pinned tool trials; AGPL/paid/latest/credentials reject',()=>{
 assert.equal(evaluateToolCandidate(good).verdict,'trial');
 assert.equal(evaluateToolCandidate({...good,licence:'AGPL-3.0'}).verdict,'reject');
 assert.equal(evaluateToolCandidate({...good,cost:'paid'}).verdict,'reject');
 assert.equal(evaluateToolCandidate({...good,version:'latest'}).verdict,'reject');
 assert.equal(evaluateToolCandidate({...good,requiresCredentials:true}).verdict,'reject');
 assert.ok(evaluateToolCandidate({...good,licence:'SSPL'}).reasons.includes('licence_not_permissive'));});
test('install plan is sandboxed, pinned, PR-gated, rollback defined',()=>{
 const p=installPlan(good);assert.equal(p.verdict,'trial');
 assert.ok(p.steps.some(s=>s.includes('network-none')));assert.ok(p.steps.some(s=>s.startsWith('pin:opencode@1.2.3')));
 assert.ok(p.steps.some(s=>s.includes('bot-pr')));assert.match(p.rollback,/revert/u);
 assert.equal(installPlan({...good,licence:'AGPL-3.0'}).steps.length,0);});
test('discovery queue ranks by evidence score; sources untrusted-metadata only',()=>{
 const q=discoveryQueue([{...good,name:'weak',stars:10,activeMaintenance:false,headless:false,sandboxed:false},good]);
 assert.equal(q[0].candidate.name,'opencode');
 assert.ok(DISCOVERY_SOURCES.every(s=>s.trust!=='trusted-code'));
 assert.match(toolDiscoveryLabel('ar'),/[\u0600-\u06FF]/u);});
test('feature wave 2: 24 substantive feature tasks head the catalog',()=>{
 assert.ok(productionTasks.slice(0,24).every(t=>t.id.startsWith('feature')));
 assert.equal(new Set(productionTasks.slice(0,24).map(t=>t.lane)).size,12);});
