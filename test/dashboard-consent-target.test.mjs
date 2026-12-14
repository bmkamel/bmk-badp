import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {discoverDashboardOpportunities} from '../src/dashboard-opportunity-discovery.mjs';
import {eligibleDashboardTasks,consentTargetAnchor,hasConsentTarget,materializeDashboardCandidate,dashboardTaskContract,anchorRuleProposal,compactDashboardContext,singleMediaRuleKinds} from '../src/dashboard-task-engineering.mjs';
import {directKind} from '../src/director-assignment.mjs';

// A fixture base with the gap open, so the tests hold after BADP ships the rule.
const page=readFileSync(new URL('../preview/chat-page.mjs',import.meta.url),'utf8').split('\n').filter(line=>!line.startsWith('#allow-ai {')).join('\n');
const live=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const read=path=>path==='preview/chat-page.mjs'?page:live(path);
const base='d'.repeat(40);
const rule='#allow-ai { inline-size: 24px; block-size: 24px; accent-color: var(--accent); }';
const kind='dashboard-consent-target';
const propose=line=>JSON.stringify({patches:[{path:'preview/chat-page.mjs',find:consentTargetAnchor,replace:consentTargetAnchor+'\n'+line}]});

test('the consent checkbox task is discovered, eligible and on the direct path',()=>{
 assert.equal(page.split(consentTargetAnchor+'\n').length,2,'the anchor is one complete line');
 assert.match(page,/<input id="allow-ai" type="checkbox">/,'the target control exists');
 assert.equal(hasConsentTarget(page),false);
 const found=discoverDashboardOpportunities({base,read}).find(o=>o.requirement==='consent-target');
 assert.ok(found);
 const task=eligibleDashboardTasks([found]).find(t=>t.kind===kind);
 assert.deepEqual(task.allowedFiles,['preview/chat-page.mjs']);
 assert.equal(directKind(kind),true);
 assert.ok(singleMediaRuleKinds.includes(kind));
 assert.ok(compactDashboardContext(kind,{'preview/chat-page.mjs':page})['preview/chat-page.mjs'].includes(consentTargetAnchor));
});

test('only the exact one-line rule is accepted, and the task disappears once done',()=>{
 const sources={'preview/chat-page.mjs':page};
 const ok=materializeDashboardCandidate(kind,sources,propose(rule));
 assert.equal(hasConsentTarget(ok['preview/chat-page.mjs']),true);
 assert.equal(ok['preview/chat-page.mjs'].replace(consentTargetAnchor+'\n'+rule,consentTargetAnchor),page,'nothing else changed');
 assert.equal(discoverDashboardOpportunities({base,read:p=>p==='preview/chat-page.mjs'?ok[p]:read(p)}).some(o=>o.requirement==='consent-target'),false);
 assert.ok(materializeDashboardCandidate(kind,sources,propose(rule.replaceAll('24px','28px'))));
 for(const bad of [rule.replaceAll('24px','20px'),rule.replace('block-size: 24px','block-size: 26px'),rule.replace('var(--accent)','red'),rule+'\n#send{display:none}',rule.replace('#allow-ai','#send'),'#allow-ai { display: none; }'])
  assert.throws(()=>materializeDashboardCandidate(kind,sources,propose(bad)),/invalid_dashboard_patch|unsafe_dashboard_patch|dashboard_acceptance_failed/,bad);
 assert.throws(()=>materializeDashboardCandidate(kind,{'preview/chat-page.mjs':ok['preview/chat-page.mjs']},propose(rule)),/invalid_dashboard_patch_done/);
 assert.ok(dashboardTaskContract(kind).goal.includes('WCAG 2.2'));
});

test('BADP supplies the trusted anchor and keeps only the model rule line',()=>{
 const sources={'preview/chat-page.mjs':page};
 const mangled=JSON.stringify({patches:[{path:'preview/chat-page.mjs',find:'.consent{display:flex}',replace:'.consent{display:flex}\n'+rule}]});
 assert.throws(()=>materializeDashboardCandidate(kind,sources,mangled),/invalid_dashboard_patch_find/);
 assert.equal(hasConsentTarget(materializeDashboardCandidate(kind,sources,anchorRuleProposal(kind,mangled))['preview/chat-page.mjs']),true);
 assert.ok(materializeDashboardCandidate(kind,sources,anchorRuleProposal(kind,JSON.stringify({rule}))));
 assert.throws(()=>materializeDashboardCandidate(kind,sources,anchorRuleProposal(kind,JSON.stringify({rule:'#allow-ai { display: none; }'}))),/invalid_dashboard_patch/);
 assert.equal(anchorRuleProposal(kind,JSON.stringify({rule:'@media (max-width: 500px) { body { display: none; } }'})),JSON.stringify({rule:'@media (max-width: 500px) { body { display: none; } }'}),'a media line is not taken for this kind');
});
