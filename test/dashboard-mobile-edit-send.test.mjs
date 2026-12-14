import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {discoverDashboardOpportunities} from '../src/dashboard-opportunity-discovery.mjs';
import {eligibleDashboardTasks,editSendAnchor,hasMobileEditSend,materializeDashboardCandidate,dashboardTaskContract} from '../src/dashboard-task-engineering.mjs';

// A fixture base with the gap open: the live page may already carry the rule
// once BADP has shipped it, and the tests must keep passing then.
const page=readFileSync(new URL('../preview/chat-page.mjs',import.meta.url),'utf8').split('\n').filter(line=>!/^@media \(max-width: \d+px\) \{ #workspace-edit-send \{/.test(line)).join('\n');
const live=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const read=path=>path==='preview/chat-page.mjs'?page:live(path);
const base='c'.repeat(40);
const rule='@media (max-width: 560px) { #workspace-edit-send { width: 100%; min-height: 48px; } }';

test('the queue discovers the mobile edit button task on the current page and makes it eligible',()=>{
 assert.equal(page.split(editSendAnchor+'\n').length,2,'the anchor is one complete line of the page');
 assert.equal(hasMobileEditSend(page),false);
 const found=discoverDashboardOpportunities({base,read}).find(o=>o.requirement==='mobile-edit-send');
 assert.ok(found,'discovered');
 const task=eligibleDashboardTasks([found]).find(t=>t.kind==='dashboard-mobile-edit-send');
 assert.deepEqual(task.allowedFiles,['preview/chat-page.mjs']);
 assert.ok(dashboardTaskContract('dashboard-mobile-edit-send').goal.includes('#workspace-edit-send'));
});

test('only the exact one-line CSS rule is accepted, and the task disappears once done',()=>{
 const sources={'preview/chat-page.mjs':page};
 const ok=materializeDashboardCandidate('dashboard-mobile-edit-send',sources,JSON.stringify({patches:[{path:'preview/chat-page.mjs',find:editSendAnchor,replace:editSendAnchor+'\n'+rule}]}));
 assert.equal(hasMobileEditSend(ok['preview/chat-page.mjs']),true);
 assert.equal(ok['preview/chat-page.mjs'].replace(editSendAnchor+'\n'+rule,editSendAnchor),page,'nothing else changed');
 assert.equal(discoverDashboardOpportunities({base,read:p=>p==='preview/chat-page.mjs'?ok[p]:read(p)}).some(o=>o.requirement==='mobile-edit-send'),false);
 for(const bad of [rule.replace('560px','900px'),rule.replace('48px','40px'),rule+'\n#send{display:none}',rule.replace('#workspace-edit-send','#send'),'@media (max-width: 560px) { body { display: none; } }'])
  assert.throws(()=>materializeDashboardCandidate('dashboard-mobile-edit-send',sources,JSON.stringify({patches:[{path:'preview/chat-page.mjs',find:editSendAnchor,replace:editSendAnchor+'\n'+bad}]})),/invalid_dashboard_patch|unsafe_dashboard_patch|dashboard_acceptance_failed/);
});

test('every single-file media-rule task gets the one-patch prompt, never the two-file prompt',async()=>{
 const {singleMediaRuleKinds}=await import('../src/dashboard-task-engineering.mjs');
 assert.ok(singleMediaRuleKinds.includes('dashboard-mobile-edit-send'));
 for(const kind of singleMediaRuleKinds)assert.equal(dashboardTaskContract(kind).files.length,1,kind);
});

test('BADP supplies the trusted anchor; only the model rule line is kept and still verified exactly',async()=>{
 const {anchorRuleProposal}=await import('../src/dashboard-task-engineering.mjs');
 const sources={'preview/chat-page.mjs':page};
 const mangled=JSON.stringify({patches:[{path:'preview/chat-page.mjs',find:'.edit-row{display:flex;gap:8px}',replace:'.edit-row{display:flex;gap:8px}\n'+rule}]});
 assert.throws(()=>materializeDashboardCandidate('dashboard-mobile-edit-send',sources,mangled),/invalid_dashboard_patch_find/,'the failure seen in run 49255578372');
 const fixed=materializeDashboardCandidate('dashboard-mobile-edit-send',sources,anchorRuleProposal('dashboard-mobile-edit-send',mangled));
 assert.equal(hasMobileEditSend(fixed['preview/chat-page.mjs']),true);
 assert.ok(materializeDashboardCandidate('dashboard-mobile-edit-send',sources,anchorRuleProposal('dashboard-mobile-edit-send',JSON.stringify({rule}))));
 for(const bad of ['@media (max-width: 560px) { body { display: none; } }',rule.replace('48px','44px')])
  assert.throws(()=>materializeDashboardCandidate('dashboard-mobile-edit-send',sources,anchorRuleProposal('dashboard-mobile-edit-send',JSON.stringify({rule:bad}))),/invalid_dashboard_patch|dashboard_acceptance_failed/,'the rule itself is still verified');
 assert.equal(anchorRuleProposal('dashboard-data-freshness',mangled),mangled,'two-file tasks are untouched');
 assert.equal(anchorRuleProposal('dashboard-mobile-edit-send','not json'),'not json');
});
