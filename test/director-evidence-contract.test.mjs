import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,cpSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {directorEvidenceKind as kind,directorEvidencePath as path,directorEvidenceAnchor as anchor,directorEvidencePresent as present,directorEvidenceFixture as fixture} from '../src/director-evidence-contract.mjs';
import {materializeDashboardCandidate,generateDashboardCandidate,verifyDashboardCandidate} from '../src/dashboard-task-engineering.mjs';
import {compare,decisions} from '../src/research-cycle.mjs';
import {planAssignment} from '../src/director-assignment.mjs';
import {budgetSchema} from '../src/d1-ai-budget.mjs';

const actual=readFileSync(new URL('../'+path,import.meta.url),'utf8');
const original=present(actual)?actual.replace(/^  all\(\x60SELECT id,kind,run_id,pr,merge_sha,.*created_at AS requested_at,.*$/m,()=>anchor):actual;
const before={[path]:original};
const base='a'.repeat(40);
const sha='b'.repeat(40);
const repo='https://github.com/bmkamel/bmk-badp';
const run=n=>repo+'/actions/runs/'+n;
const patched=()=>materializeDashboardCandidate(kind,before,fixture())[path];

test('director evidence projection accepts only a single read-only SELECT column',()=>{
 const after=patched();
 assert.ok(present(after));
 assert.equal(verifyDashboardCandidate(kind,{[path]:after}),true);
 assert.throws(()=>materializeDashboardCandidate(kind,{[path]:after},fixture()));
 const p=JSON.parse(fixture());
 p.patches[0].replace=p.patches[0].replace.replace('evidence,','evidence,secret,');
 assert.throws(()=>materializeDashboardCandidate(kind,before,JSON.stringify(p)));
 const off=JSON.parse(fixture());off.patches[0].path='preview/auth.mjs';
 assert.throws(()=>materializeDashboardCandidate(kind,before,JSON.stringify(off)));
 const indent=JSON.parse(fixture());indent.patches[0].find='    '+indent.patches[0].find.trimStart();indent.patches[0].replace='    '+indent.patches[0].replace.trimStart();
 assert.equal(materializeDashboardCandidate(kind,before,JSON.stringify(indent))[path],after);
});

test('model route proposes the projection through an existing metered provider, with no deterministic fallback',async()=>{
 const sql=new DatabaseSync(':memory:');
 try{
  sql.exec(budgetSchema);
  const db={prepare:q=>({bind:(...args)=>({run:async()=>({meta:sql.prepare(q).run(...args)})})})};
  let calls=0;const attempts=[];
  const result=await generateDashboardCandidate({kind,sources:before,db,groqApiKey:'fixture',groqFreeVerified:true,
   record:async(provider,outcome)=>attempts.push([provider,outcome]),fetcher:async(_url,options)=>{
    calls++;
    const messages=JSON.parse(options.body).messages;
    assert.match(messages[0].content,/SELECT anchor/);
    assert.match(messages[1].content,/director_assignments/);
    return Response.json({choices:[{finish_reason:'stop',message:{content:fixture()}}],usage:{}});
   }});
  assert.equal(calls,1);
  assert.deepEqual(attempts,[['groq','accepted']]);
  assert.equal(result.provider,'groq');
  assert.equal(result.result[path],patched());
  assert.equal(sql.prepare('SELECT sum(requests) AS n FROM ai_daily_budget').get().n,1);
  const absent=await generateDashboardCandidate({kind,sources:before,db,record:()=>{}});
  assert.equal(absent.result,undefined);
 }finally{sql.close();}
});

test('office route returns recorded QA and review links using SQLite and rejects foreign evidence',async()=>{
 const sql=new DatabaseSync(':memory:');
 const dir=mkdtempSync(join(tmpdir(),'badp-director-evidence-'));
 try{
  sql.exec("CREATE TABLE director_assignments(id TEXT,kind TEXT,run_id TEXT,pr INTEGER,merge_sha TEXT,reason TEXT,stage_owner TEXT,created_at INTEGER,updated_at INTEGER,status TEXT,evidence TEXT)");
  const evidence=JSON.stringify({qaRun:run('234'),review:{run:run('345')},runUrl:'https://foreign.invalid/private',deployment:{sourceSha:sha}});
  sql.prepare("INSERT INTO director_assignments VALUES ('test-director','director-evidence-query','123',42,?,NULL,'release-verifier',100,101,'deployed',?)").run(sha,evidence);
  const db={prepare(q){return {bind(...params){return {all:async()=>({results:sql.prepare(q).all(...params)}),first:async()=>sql.prepare(q).get(...params)??null};}};}};
  cpSync(new URL('../preview/',import.meta.url),join(dir,'preview'),{recursive:true});
  cpSync(new URL('../src/',import.meta.url),join(dir,'src'),{recursive:true});
  writeFileSync(join(dir,'preview/office-before.mjs'),original);
  writeFileSync(join(dir,'preview/office-after.mjs'),patched());
  const old=(await import(pathToFileURL(join(dir,'preview/office-before.mjs')).href)).officeRoute;
  const next=(await import(pathToFileURL(join(dir,'preview/office-after.mjs')).href)).officeRoute;
  const env={ENGINE_DB:db,GITHUB_ALLOWED_ID:'fixture'};
  const invoke=async fn=>(await fn(new Request('https://example.invalid/api/office'),env,{})).json();
  const a=await invoke(old),b=await invoke(next);
  const oldRecord=a.assignments.find(x=>x.id==='test-director'),newRecord=b.assignments.find(x=>x.id==='test-director');
  assert.ok(oldRecord&&newRecord);
  assert.equal(oldRecord.status,'verified');
  assert.equal(newRecord.status,'verified');
  assert.equal(newRecord.shipped,true);
  assert.ok(!oldRecord.evidence.some(x=>x.url===run('234')));
  assert.ok(newRecord.evidence.some(x=>x.url===run('234')));
  assert.ok(newRecord.evidence.some(x=>x.url===run('345')));
  assert.ok(!JSON.stringify(b).includes('foreign.invalid'));
  assert.deepEqual({...newRecord,evidence:oldRecord.evidence},oldRecord);
  assert.equal(sql.prepare("SELECT evidence FROM director_assignments WHERE id='test-director'").get().evidence,evidence);
 }finally{sql.close();rmSync(dir,{recursive:true,force:true});}
});

test('research admits the distinct unresolved query gap, and stops proposing it after delivery',()=>{
 const read=p=>p===path?original:readFileSync(new URL('../'+p,import.meta.url),'utf8');
 const charter=read('docs/operating-charter.md');
 const sources=[{name:'openhands',features:['observability']}];
 const findings=compare({sources,read,base,inventory:[]});
 const gap=findings.opportunities.find(o=>o.acceptanceTest===kind);
 assert.ok(gap);
 assert.equal(decisions({opportunities:[gap],charter,base,openKinds:[]})[0].decision,'approved');
 assert.equal(planAssignment({opportunities:[gap],charter,base}).kind,kind);
 assert.equal(planAssignment({opportunities:[gap],charter:'not approved',base}),null);
 assert.ok(!compare({sources,base,inventory:[],read:p=>p===path?patched():read(p)}).opportunities.some(o=>o.acceptanceTest===kind));
});
