import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {engineeringReadinessRoute} from '../preview/engineering-readiness.mjs';
import worker from '../preview/worker.mjs';
test('migration is additive, repeatable and matches readiness query',async t=>{
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());
 const migration=readFileSync(new URL('../db/0020_engineering_services.sql',import.meta.url),'utf8');
 sql.exec(migration);sql.exec(migration);
 sql.exec("CREATE TABLE ai_daily_budget(provider TEXT,day INTEGER,requests INTEGER,units INTEGER); INSERT INTO ai_daily_budget VALUES ('groq',CAST(unixepoch()/86400 AS INTEGER),8,10000)");
 const db={prepare(q){const s=sql.prepare(q);return {all:async()=>({results:s.all()}),first:async()=>s.get()};}};
 const response=await engineeringReadinessRoute(new Request('https://example.com/api/engineering/readiness'),{ENGINE_DB:db},{});
 assert.equal(response.status,200);const result=await response.json();assert.equal(result.storageReady,true);assert.equal(result.productionReady,false);assert.equal(result.budget[0].requests,8);
 assert.deepEqual(result.counts,{activeLeases:0,auditEvents:0,knowledgeEntries:0});
});
test('operational endpoint rejects unauthenticated access and writes',async()=>{
 const response=await worker.fetch(new Request('https://example.com/api/engineering/readiness'),{});
 assert.equal(response.status,401);
 assert.equal((await engineeringReadinessRoute(new Request('https://example.com/api/engineering/readiness',{method:'POST'}),{},{})).status,405);
});
test('missing database cannot be reported as production ready',async()=>{
 assert.equal((await engineeringReadinessRoute(new Request('https://example.com/api/engineering/readiness'),{},{})).status,503);
});
