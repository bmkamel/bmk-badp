import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {discoverDashboardOpportunities} from '../src/dashboard-opportunity-discovery.mjs';
import {dashboardTaskContract,deterministicDashboardCandidate,eligibleDashboardTasks,materializeDashboardCandidate,verifyDashboardCandidate} from '../src/dashboard-task-engineering.mjs';

const kind='dashboard-quota-transparency';
const paths=dashboardTaskContract(kind).files;
const source=Object.fromEntries(paths.map(path=>[path,readFileSync(new URL('../'+path,import.meta.url),'utf8')]));

test('research makes only the exact observed-reservations task eligible, then the reviewed transform satisfies its contract',()=>{
 const base='a'.repeat(40);
 const report=discoverDashboardOpportunities({base,read:path=>readFileSync(new URL('../'+path,import.meta.url),'utf8')});
 const opportunity=eligibleDashboardTasks(report).find(item=>item.kind===kind);
 assert.ok(opportunity);
 assert.equal(opportunity.executionAuthorized,false);
 assert.equal(opportunity.verifierAvailable,true);
 assert.deepEqual(opportunity.allowedFiles,paths);
 const result=deterministicDashboardCandidate(kind,source);
 assert.equal(result.provider,'BADP-reviewed-transform');
 assert.ok(verifyDashboardCandidate(kind,result.result));
 assert.match(result.result['preview/engineering.mjs'],/NULL AS reportedCost/);
 assert.match(result.result['preview/chat-page.mjs'],/التكلفة غير معروفة/u);
 assert.equal(deterministicDashboardCandidate(kind,result.result),null);
});

test('the API exposes only allowlisted daily reservations and cannot label estimates as remaining vendor capacity',()=>{
 const contract=dashboardTaskContract(kind);
 const reviewed=deterministicDashboardCandidate(kind,source).result;
 assert.ok(contract.checks[0][1](reviewed[paths[0]]));
 const leaked={...reviewed,[paths[0]]:reviewed[paths[0]].replace('NULL AS reportedCost FROM ai_daily_budget','api_key AS reportedCost FROM ai_daily_budget')};
 assert.equal(verifyDashboardCandidate(kind,leaked),false);
 const falseCost={...reviewed,[paths[1]]:reviewed[paths[1]].replace("t('Cost unknown','التكلفة غير معروفة')","'$0'").replace('not provider quota remaining','remaining provider quota')};
 assert.equal(verifyDashboardCandidate(kind,falseCost),false);
});

test('candidate materialization rejects writes outside the two reviewed files',()=>{
 const patches=JSON.parse(deterministicDashboardCandidate(kind,source).proposal).patches;
 assert.equal(patches.length,2);
 assert.throws(()=>materializeDashboardCandidate(kind,source,JSON.stringify({patches:[...patches,{path:'src/engineering-authorization.mjs',find:'x',replace:'y'}]})),/invalid_dashboard_patches/);
});
