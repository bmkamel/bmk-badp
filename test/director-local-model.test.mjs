import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cpuProfile} from '../scripts/open-weight-cpu-manifest.mjs';
import {localDirectorProfile,proposeLocalDirector,acceptLocalDirector} from '../src/director-local-model.mjs';
import {directorEvidenceKind as kind,directorEvidencePath as path,directorEvidenceAnchor as anchor,directorEvidenceFixture as fixture,directorEvidencePresent as present} from '../src/director-evidence-contract.mjs';

const actual=readFileSync(new URL('../'+path,import.meta.url),'utf8');
const source=present(actual)?actual.replace(/^  all\(\x60SELECT id,kind,run_id,pr,merge_sha,.*created_at AS requested_at,.*$/m,()=>anchor):actual;
const base='b'.repeat(40),run='1234',attempt='1';
const plan=profile=>({kind,base,id:'0b0e0f00-0000-4000-8000-000000000001',localProfile:profile});
const response=(profile,proposal=fixture())=>Response.json({model:cpuProfile(profile).alias,choices:[{finish_reason:'stop',message:{content:proposal}}]});

test('both admitted local model profiles use only loopback and preserve the exact acceptance gate',async()=>{
 for(const profile of ['qwen-coder-1.5b','qwen-coder-7b']){
  assert.equal(localDirectorProfile(kind,profile),profile);
  const p=plan(profile);
  let calls=0;
  const packet=await proposeLocalDirector({plan:p,run,attempt,profile,source,fetcher:async(url,opts)=>{
   calls++;
   assert.equal(url,'http://127.0.0.1:18739/v1/chat/completions');
   assert.equal(opts.redirect,'error');
   assert.equal(opts.headers.authorization,undefined);
   const req=JSON.parse(opts.body);
   assert.equal(req.model,cpuProfile(profile).alias);
   assert.equal(req.tools,undefined);
   assert.match(req.messages[1].content,/director_assignments/);
   assert.deepEqual(JSON.parse(req.messages[1].content).files,{[path]:anchor});
   assert.equal(req.max_tokens,192);
   assert.ok(Buffer.byteLength(JSON.stringify(req.messages))<1200);
   return response(profile);
  }});
  assert.equal(calls,1);
  assert.equal(packet.modelDigest,cpuProfile(profile).digest);
  const result=acceptLocalDirector({packet,plan:p,run,attempt,source});
  assert.equal(result.provider,'llama-cpp-'+profile);
  assert.ok(present(result.result[path]));
  for(const invalid of [{...packet,base:'a'.repeat(40)},{...packet,run:'9'},{...packet,attempt:'2'},{...packet,modelDigest:'0'.repeat(64)},{...packet,sourceDigest:'0'.repeat(64)}]){
   assert.throws(()=>acceptLocalDirector({packet:invalid,plan:p,run,attempt,source}),/local_director_identity_mismatch/);
  }
 }
 assert.equal(localDirectorProfile(kind,'gpt-oss-20b'),null);
 assert.equal(localDirectorProfile('dashboard-data-freshness','qwen-coder-7b'),null);
 assert.equal(localDirectorProfile(kind,'off'),null);
});

test('an invalid model response does not produce an accepted candidate or fallback patch',async()=>{
 const profile='qwen-coder-1.5b',p=plan(profile);
 const bad=JSON.parse(fixture());
 bad.patches[0].replace=bad.patches[0].replace.replace('evidence,','evidence,secret,');
 await assert.rejects(proposeLocalDirector({plan:p,run,attempt,profile,source,fetcher:async()=>response(profile,JSON.stringify(bad))}),/invalid_dashboard_evidence_patch/);
 await assert.rejects(proposeLocalDirector({plan:p,run,attempt,profile,source,fetcher:async()=>Response.json({model:'unknown',choices:[{finish_reason:'stop',message:{content:fixture()}}]})}),/invalid_local_director_output/);
 await assert.rejects(proposeLocalDirector({plan:{...p,kind:'dashboard-data-freshness'},run,attempt,profile,source,fetcher:()=>{throw Error('network forbidden');}}),/invalid_local_director_scope/);
});

test('auto selects only an admitted pinned profile and records its actual identity',async()=>{
 assert.equal(localDirectorProfile(kind,'auto'),'auto');
 const p=plan('auto');
 for(const profile of ['qwen-coder-7b','qwen-coder-1.5b']){
  const packet=await proposeLocalDirector({plan:p,run,attempt,profile,source,fetcher:async()=>response(profile)});
  assert.equal(acceptLocalDirector({packet,plan:p,run,attempt,source}).provider,'llama-cpp-'+profile);
  assert.throws(()=>acceptLocalDirector({packet:{...packet,profile:'gpt-oss-20b'},plan:p,run,attempt,source}));
  assert.throws(()=>acceptLocalDirector({packet,plan:plan(profile==='qwen-coder-7b'?'qwen-coder-1.5b':'qwen-coder-7b'),run,attempt,source}));
 }
 const workflow=readFileSync(new URL('../.github/workflows/director-assignments.yml',import.meta.url),'utf8');
 assert.match(workflow,/vars\.BADP_DIRECTOR_LOCAL_PROFILE \|\| 'auto'/);
 const shell=readFileSync(new URL('../scripts/open-weight-cpu-run.sh',import.meta.url),'utf8');
 assert.match(shell,/if \[\[ "\$profile" == auto[^\n]+\n  profile=qwen-coder-1\.5b\nfi/);
 assert.ok(shell.indexOf('config=$(node')<shell.indexOf('curl -fsSL'));
});


test('local inference timeout fails closed without manufacturing a candidate',async()=>{
 const profile='qwen-coder-1.5b';
 let calls=0;
 await assert.rejects(proposeLocalDirector({plan:plan('auto'),run,attempt,profile,source,fetcher:async()=>{calls++;throw new DOMException('expired','TimeoutError');}}),/local_director_timeout/);
 assert.equal(calls,1);
 await assert.rejects(proposeLocalDirector({plan:plan('auto'),run,attempt,profile,source,fetcher:async()=>Response.json({model:cpuProfile(profile).alias,choices:[{finish_reason:'length',message:{content:fixture()}}]})}),/invalid_local_director_output/);
});
