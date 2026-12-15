import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {discoverDashboardOpportunities} from '../src/dashboard-opportunity-discovery.mjs';
import {eligibleDashboardTasks,deterministicDashboardCandidate,verifyDashboardCandidate} from '../src/dashboard-task-engineering.mjs';

import {quotaBase} from './fixtures/quota-transparency-base.mjs';

const base='a'.repeat(40);
const live=Object.fromEntries(['preview/engineering.mjs','preview/chat-page.mjs','preview/worker.mjs']
 .map(path=>[path,readFileSync(new URL('../'+path,import.meta.url),'utf8')]));

// Fixed pre-repair fixture: discovery tests must remain valid after the
// production dashboard has been improved by the engineering queue.
const current={
 'preview/engineering.mjs':[
  '        SELECT id,kind,recipe,status,run_id,pr,merge_sha,evidence,requested_at,NULL AS reason,NULL AS research,NULL AS provider FROM engineering_queue WHERE owner=?',
  '        UNION ALL SELECT id,kind,NULL,status,run_id,pr,merge_sha,evidence,requested_at,reason,research,provider FROM engineering_model_tasks WHERE owner=?',
  '      return reply({tasks:results,intake:intake.results,usage:usage.results,paused:control?.paused!==0,inspection,discovery});'
 ].join('\n'),
 'preview/chat-page.mjs':[
  '    const {tasks,intake=[],usage=[],paused,inspection,discovery}=await engineering();',
  "    const status=$('engineering-inspection');",
  "    status.textContent=inspection ? t('Latest inspection: ','آخر فحص: ')+new Date(inspection.day*86400000).toISOString().slice(0,10) : '';",
  "       if(task.reason) line.append(node('small',task.reason));"
 ].join('\n'),
 'preview/worker.mjs':''
};

test('reports unmet dashboard contracts with immutable evidence but no execution authority',()=>{
 const report=discoverDashboardOpportunities({base,read:path=>current[path]});
 assert.ok(report.length>=3);
 assert.deepEqual(report,discoverDashboardOpportunities({base,read:path=>current[path]}));
 assert.ok(report.every(item=>item.base===base&&item.executionAuthorized===false&&item.status==='review-required'));
 assert.ok(report.filter(item=>item.verifierAvailable).every(item=>item.excludedReason===null));
 assert.ok(report.filter(item=>!item.verifierAvailable).every(item=>item.excludedReason==='trusted_task_specific_verifier_missing'));
 assert.deepEqual(eligibleDashboardTasks(report).map(item=>item.requirement),['data-freshness','retry-visibility','quota-transparency']);
 assert.ok(report.every(item=>item.allowedFiles.length>0&&item.evidence.length===item.allowedFiles.length));
});

test('removes the freshness opportunity only when both API and bilingual UI evidence exist',()=>{
 const source={...current,
  'preview/engineering.mjs':current['preview/engineering.mjs']+'\nconst response = {generatedAt:new Date().toISOString()};',
  'preview/chat-page.mjs':current['preview/chat-page.mjs']+'\nconst generatedAt = new Date().toISOString(); const label = "Last updated · آخر تحديث"; const shown = new Date(generatedAt);',
 };
 assert.ok(!discoverDashboardOpportunities({base,read:path=>source[path]}).some(item=>item.requirement==='data-freshness'));
});

test('rejects invalid commits, unbounded inputs and missing source files',()=>{
 assert.throws(()=>discoverDashboardOpportunities({base:'bad',read:()=>''}),/invalid_dashboard_inventory/);
 assert.throws(()=>discoverDashboardOpportunities({base,read:path=>path==='preview/chat-page.mjs'?'x'.repeat(300001):''}),/invalid_dashboard_source/);
 assert.throws(()=>discoverDashboardOpportunities({base,read:()=>undefined}),/invalid_dashboard_source/);
});

test('discovery tracks each completed reviewed repair without authorizing execution',()=>{
 const first=deterministicDashboardCandidate('dashboard-data-freshness',current);
 assert.ok(first);
 const afterFirst=discoverDashboardOpportunities({base,read:path=>first.result[path]});
 assert.deepEqual(eligibleDashboardTasks(afterFirst).map(item=>item.requirement),['retry-visibility','quota-transparency']);
 const second=deterministicDashboardCandidate('dashboard-retry-visibility',first.result);
 assert.ok(second);
 const afterSecond=discoverDashboardOpportunities({base,read:path=>second.result[path]});
 assert.deepEqual(eligibleDashboardTasks(afterSecond).map(item=>item.requirement),['quota-transparency']);
 assert.ok(afterSecond.every(item=>item.executionAuthorized===false));
});
test('quota transparency disappears only after a fully verified bilingual candidate',()=>{
 const candidate=deterministicDashboardCandidate('dashboard-quota-transparency',quotaBase);
 assert.ok(candidate);
 assert.equal(verifyDashboardCandidate('dashboard-quota-transparency',candidate.result),true);
 assert.equal(discoverDashboardOpportunities({base,read:path=>candidate.result[path]}).some(item=>item.requirement==='quota-transparency'),false);
});
test('live inventory agrees with acceptance for both registered contracts',()=>{
 const findings=discoverDashboardOpportunities({base,read:path=>live[path]});
 for(const requirement of ['data-freshness','retry-visibility','quota-transparency']){
  assert.equal(findings.some(item=>item.requirement===requirement),!verifyDashboardCandidate('dashboard-'+requirement,live));
 }
});
