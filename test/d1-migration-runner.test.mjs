import test from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {MIGRATIONS,runD1Migrations,isD1QuotaResponse,D1MigrationError} from '../src/d1-migration-runner.mjs';
const ok=results=>({status:200,body:{success:true,result:[{success:true,results}]}});
const quota={status:400,body:{success:false,errors:[{code:7500,message:'You have exceeded the daily free tier limit of 5,000,000 rows read'}]}};
const readFileStub=async file=>`-- ${file}`;
test('0026 read indexes are in the deploy list and idempotent',async()=>{
 assert.ok(MIGRATIONS.some(m=>m.file==='db/0026_d1_read_indexes.sql'));
 const sql=await readFile(new URL('../db/0026_d1_read_indexes.sql',import.meta.url),'utf8');
 for(const stmt of sql.split(';').map(s=>s.trim()).filter(Boolean))
  assert.match(stmt,/^CREATE INDEX IF NOT EXISTS /u,stmt);
});
test('quota-blocked guard defers remaining migrations instead of failing deploy',async()=>{
 const logs=[];
 const out=await runD1Migrations({query:async()=>quota,readFile:readFileStub,log:l=>logs.push(l)});
 assert.equal(out.applied.length,0);
 assert.equal(out.deferred.length,MIGRATIONS.length);
 assert.ok(out.deferred.every(d=>d.reason==='d1_quota_deferred'));
 assert.ok(logs.some(l=>l.includes('::warning::')));
});
test('quota on apply defers that and later migrations, earlier ones applied',async()=>{
 let n=0;
 const query=async sql=>{n++;return sql.includes('sqlite_master')?ok([]):(n<2?ok([]):quota);};
 const out=await runD1Migrations({query,readFile:readFileStub,migrations:MIGRATIONS.slice(0,3)});
 assert.deepEqual(out.applied,[MIGRATIONS[0].file]);
 assert.equal(out.deferred.length,2);
});
test('guard index present skips rebuild migrations',async()=>{
 const out=await runD1Migrations({query:async()=>ok([{name:'x'}]),readFile:readFileStub,
  migrations:[MIGRATIONS[2],MIGRATIONS[3]]});
 assert.equal(out.skipped.length,2);assert.equal(out.applied.length,0);
});
test('real SQL error fails with API body logged and secrets redacted',async()=>{
 const bad={status:400,body:{success:false,errors:[{message:'near "X": syntax error Bearer abc.def-123'}]}};
 await assert.rejects(
  runD1Migrations({query:async()=>bad,readFile:readFileStub,migrations:[MIGRATIONS[0]]}),
  error=>error instanceof D1MigrationError&&/syntax error/u.test(error.message)&&!/abc\.def/u.test(error.message));
 assert.equal(isD1QuotaResponse(400,bad.body),false);
 assert.equal(isD1QuotaResponse(429,{}),true);
});
