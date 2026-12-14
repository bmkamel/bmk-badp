import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {discoverDashboardOpportunities} from '../src/dashboard-opportunity-discovery.mjs';
import {eligibleDashboardTasks,fileTargetAnchor,hasFileTarget,materializeDashboardCandidate,dashboardTaskContract,anchorRuleProposal,compactDashboardContext,singleMediaRuleKinds} from '../src/dashboard-task-engineering.mjs';
import {directKind} from '../src/director-assignment.mjs';

// A fixture base with the gap open, so the tests hold after BADP ships the rule.
const page=readFileSync(new URL('../preview/chat-page.mjs',import.meta.url),'utf8').split('\n').filter(line=>!line.startsWith('#file {')).join('\n');
const live=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const read=path=>path==='preview/chat-page.mjs'?page:live(path);
const base='f'.repeat(40);
const rule='#file { min-height: 44px; }';
const kind='dashboard-file-target';
const propose=line=>JSON.stringify({patches:[{path:'preview/chat-page.mjs',find:fileTargetAnchor,replace:fileTargetAnchor+'\n'+line}]});

test('the attach-file task is discovered, eligible and on the direct path',()=>{
 assert.equal(page.split(fileTargetAnchor+'\n').length,2,'the anchor is one complete line');
 assert.match(page,/<input id="file" type="file"/,'the target control exists');
 assert.equal(hasFileTarget(page),false);
 const found=discoverDashboardOpportunities({base,read}).find(o=>o.requirement==='file-target');
 assert.ok(found);
 const task=eligibleDashboardTasks([found]).find(t=>t.kind===kind);
 assert.deepEqual(task.allowedFiles,['preview/chat-page.mjs']);
 assert.equal(directKind(kind),true);
 assert.ok(singleMediaRuleKinds.includes(kind));
 assert.ok(compactDashboardContext(kind,{'preview/chat-page.mjs':page})['preview/chat-page.mjs'].includes(fileTargetAnchor));
});

test('only the exact one-line rule is accepted, and the task disappears once done',()=>{
 const sources={'preview/chat-page.mjs':page};
 const ok=materializeDashboardCandidate(kind,sources,propose(rule));
 assert.equal(hasFileTarget(ok['preview/chat-page.mjs']),true);
 assert.equal(ok['preview/chat-page.mjs'].replace(fileTargetAnchor+'\n'+rule,fileTargetAnchor),page,'nothing else changed');
 assert.equal(discoverDashboardOpportunities({base,read:p=>p==='preview/chat-page.mjs'?ok[p]:read(p)}).some(o=>o.requirement==='file-target'),false);
 assert.ok(materializeDashboardCandidate(kind,sources,propose(rule.replace('44px','48px'))));
 for(const bad of [rule.replace('44px','40px'),rule.replace('44px','60px'),rule.replace('min-height','height'),rule+'\n#send{display:none}',rule.replace('#file','#send'),'#file { display: none; }'])
  assert.throws(()=>materializeDashboardCandidate(kind,sources,propose(bad)),/invalid_dashboard_patch|unsafe_dashboard_patch|dashboard_acceptance_failed/,bad);
 assert.throws(()=>materializeDashboardCandidate(kind,{'preview/chat-page.mjs':ok['preview/chat-page.mjs']},propose(rule)),/invalid_dashboard_patch_done/);
 assert.ok(dashboardTaskContract(kind).goal.includes('44px'));
});

test('BADP supplies the trusted anchor and keeps only the model rule line',()=>{
 const sources={'preview/chat-page.mjs':page};
 const mangled=JSON.stringify({patches:[{path:'preview/chat-page.mjs',find:'.tools input{max-width:100%}',replace:'.tools input{max-width:100%}\n'+rule}]});
 assert.throws(()=>materializeDashboardCandidate(kind,sources,mangled),/invalid_dashboard_patch_find/);
 assert.equal(hasFileTarget(materializeDashboardCandidate(kind,sources,anchorRuleProposal(kind,mangled))['preview/chat-page.mjs']),true);
 assert.ok(materializeDashboardCandidate(kind,sources,anchorRuleProposal(kind,JSON.stringify({rule}))));
 assert.throws(()=>materializeDashboardCandidate(kind,sources,anchorRuleProposal(kind,JSON.stringify({rule:'#file { display: none; }'}))),/invalid_dashboard_patch/);
 assert.equal(anchorRuleProposal(kind,JSON.stringify({rule:'@media (max-width: 500px) { body { display: none; } }'})),JSON.stringify({rule:'@media (max-width: 500px) { body { display: none; } }'}),'a media line is not taken for this kind');
});
