import test from 'node:test';import assert from 'node:assert/strict';
import {assessCycleHealth,hatchetJob,githubMcpConfig} from '../src/cycle-health.mjs';
import {buildCodingLane} from '../src/oss-integrations.mjs';
const now=Date.UTC(2026,11,19,16,0);
test('healthy when run and publication are fresh',()=>{
 const r=assessCycleHealth({now,lastRunAt:now-10*60000,lastBotPublicationAt:now-60*60000,consecutiveZeroPublish:0});
 assert.equal(r.verdict,'healthy');assert.equal(r.action,'none');assert.match(r.label.ar,/[\u0600-\u06FF]/u);});
test('stale scheduler dispatches team, unknown run time is stale not fresh',()=>{
 assert.equal(assessCycleHealth({now,lastRunAt:now-90*60000,lastBotPublicationAt:now-60*60000}).action,'dispatch_team');
 const u=assessCycleHealth({now});
 assert.equal(u.verdict,'stale_scheduler');assert.equal(u.runAgeMin,null);assert.equal(u.evidence,'publication_time_unverified');});
test('repeated zero publish repairs; >26h no publication escalates; pause wins',()=>{
 assert.equal(assessCycleHealth({now,lastRunAt:now-5*60000,lastBotPublicationAt:now-120*60000,consecutiveZeroPublish:3}).action,'repair');
 assert.equal(assessCycleHealth({now,lastRunAt:now-5*60000,lastBotPublicationAt:now-30*3600000}).verdict,'escalate_owner');
 assert.equal(assessCycleHealth({now,paused:true,lastRunAt:now-999*60000}).verdict,'paused');});
test('hatchet/github-mcp adapters are gated, pinned, read-only',()=>{
 const h=hatchetJob({name:'team-cycle',lane:'development'});
 assert.equal(h.ok,true);assert.equal(h.licence,'MIT');assert.match(h.gated,/self_host/);
 assert.equal(hatchetJob({name:'x'}).ok,false);
 const g=githubMcpConfig({version:'v0.10.0'});
 assert.equal(g.ok,true);assert.equal(g.writeTools,false);assert.ok(g.args.includes('--read-only'));
 assert.equal(githubMcpConfig({version:'latest'}).ok,false);});
test('goose coding lane is free-model sandboxed candidate only',()=>{
 const r=buildCodingLane({tool:'goose',pinnedVersion:'1.0.0',model:'ollama/qwen',allowedPaths:['preview/chat.mjs'],prompt:'implement task'});
 assert.equal(r.ok,true);assert.equal(r.licence,'Apache-2.0');assert.equal(r.sandbox.network,'none');
 assert.equal(r.handoff.selfApproval,false);
 assert.equal(buildCodingLane({tool:'goose',pinnedVersion:'1.0.0',model:'paid/model',allowedPaths:[],prompt:'x'}).ok,false);});
