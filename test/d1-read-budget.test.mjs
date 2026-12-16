import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {D1_DAILY_LIMIT,D1_DAILY_TARGET,STAGE_BUDGETS,budgetTotal,pacingDecision,meteredStatement,makeSnapshot,snapshotFresh,estimateDailyReads} from '../src/d1-read-budget.mjs';
import {MIGRATIONS} from '../src/d1-migration-runner.mjs';

test('stage budgets sum under the 1M target, 20% of free limit',()=>{
 assert.ok(budgetTotal()<=D1_DAILY_TARGET);
 assert.equal(D1_DAILY_TARGET,D1_DAILY_LIMIT/5);
 for(const s of ['auth','publish','director','lanes','queue','office','chat'])assert.ok(STAGE_BUDGETS[s]>0,s);
});
test('full-production estimate stays under 1M rows/day',()=>{
 const e=estimateDailyReads();
 assert.ok(e.total<D1_DAILY_TARGET,JSON.stringify(e));
});
test('essential auth/publish never paced out; nonessential defers ahead of pace',()=>{
 assert.equal(pacingDecision({stage:'auth',usedEstimate:9_999_999,hourUtc:0}).allow,true);
 assert.equal(pacingDecision({stage:'publish',usedEstimate:9_999_999,hourUtc:0}).allow,true);
 assert.equal(pacingDecision({stage:'office',usedEstimate:0,hourUtc:0}).allow,true);
 const ahead=pacingDecision({stage:'office',usedEstimate:100_000,hourUtc:0});
 assert.equal(ahead.allow,false);assert.equal(ahead.defer,true);
 assert.equal(pacingDecision({stage:'lanes',usedEstimate:STAGE_BUDGETS.lanes,hourUtc:23}).reason,'stage_budget_exhausted');
});
test('metered statement counts returned rows and reports usage',async()=>{
 const s=meteredStatement(async()=>({results:[1,2,3]}),{stage:'lanes'});
 await s('SELECT x FROM t');await s('UPDATE t SET x=1');
 assert.deepEqual(s.usage(),{stage:'lanes',queries:1,rows:3,budget:STAGE_BUDGETS.lanes});
});
test('snapshot freshness bounds reference-data reuse',()=>{
 let t=1000;const snap=makeSnapshot({roles:[1]},{now:()=>t,ttlMs:60000});
 assert.equal(snapshotFresh(snap,{now:()=>t+30000}),true);
 assert.equal(snapshotFresh(snap,{now:()=>t+61000}),false);
});
test('0028 counters/indexes in deploy list and idempotent',async()=>{
 assert.ok(MIGRATIONS.some(m=>m.file==='db/0028_d1_final_economy.sql'));
 const sql=await readFile(new URL('../db/0028_d1_final_economy.sql',import.meta.url),'utf8');
 assert.match(sql,/CREATE TABLE IF NOT EXISTS d1_counters/);
 for(const line of sql.split('\n').filter(l=>/^CREATE/.test(l)))
  assert.match(line,/IF NOT EXISTS/,line);
 assert.doesNotMatch(sql,/DROP|DELETE FROM|UPDATE /);
});
