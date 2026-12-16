import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {validateTestFirstContract,checkLockedTestSource,applyCandidatePatches,verifyTestFirstCandidate,preflightLockedTest,isImplementationPath,sha256,runNodeTests} from '../src/test-first-verifier.mjs';

const contract={id:'greeting-label',title:'Arabic greeting',objective:'Return an Arabic greeting for ar.',allowedPaths:['preview/greeting.mjs'],acceptance:['greet("ar") returns مرحبا'],risk:'low'};
const testFile={path:'test/agent-greeting-label.test.mjs',content:"import test from 'node:test';\nimport assert from 'node:assert/strict';\nimport {greet} from '../preview/greeting.mjs';\ntest('arabic',()=>assert.equal(greet('ar'),'مرحبا'));\n"};
const good=[{path:'preview/greeting.mjs',find:"return 'Hello';",replace:"return lang==='ar'?'مرحبا':'Hello';"}];

function fixture(){
 const dir=mkdtempSync(join(tmpdir(),'badp-fixture-'));
 writeFileSync(join(dir,'package.json'),'{"type":"module","scripts":{"test":"node --test"}}');
 mkdirSync(join(dir,'preview'));mkdirSync(join(dir,'test'));
 writeFileSync(join(dir,'preview/greeting.mjs'),"export function greet(lang){\n return 'Hello';\n}\n");
 writeFileSync(join(dir,'test/existing.test.mjs'),"import test from 'node:test';\nimport assert from 'node:assert/strict';\nimport {greet} from '../preview/greeting.mjs';\ntest('english',()=>assert.equal(greet('en'),'Hello'));\n");
 return dir;
}

test('only low-risk, unprotected implementation paths are eligible',()=>{
 for(const p of ['preview/chat-page.mjs','public/style.css','docs/acceptance.md'])assert.equal(isImplementationPath(p),true,p);
 for(const p of ['src/policy.mjs','preview/auth.mjs','preview/worker.mjs','preview/oauth.mjs','docs/MASTER_BLUEPRINT.md','docs/operating-charter.md','.github/workflows/ci.yml','test/a.test.mjs','preview/../src/x.mjs','preview/x.sh','db/0001_initial.sql'])assert.equal(isImplementationPath(p),false,p);
 assert.throws(()=>validateTestFirstContract({...contract,risk:'medium'}),/contract_not_low_risk/);
 assert.throws(()=>validateTestFirstContract({...contract,allowedPaths:['src/policy.mjs']}),/contract_path_not_permitted/);
 assert.equal(validateTestFirstContract(contract).testPath,'test/agent-greeting-label.test.mjs');
});

test('locked tests cannot reach the network, processes, environment or other files',()=>{
 const c=validateTestFirstContract(contract);
 assert.equal(checkLockedTestSource(c,testFile).digest,sha256(testFile.content));
 const variants=[
  testFile.content+"import {execSync} from 'node:child_process';\n",
  testFile.content+"await fetch('https://example.com');\n",
  testFile.content+"console.log(process.env.GROQ_API_KEY);\n",
  testFile.content+"import x from '../src/policy.mjs';\n",
  testFile.content+"const m=await import('node:net');\n",
  testFile.content.replace("import test from 'node:test';\n",''),
 ];
 for(const content of variants)assert.throws(()=>checkLockedTestSource(c,{...testFile,content}),/locked_test/);
 assert.throws(()=>checkLockedTestSource(c,{...testFile,path:'test/agent-other.test.mjs'}),/invalid_locked_test/);
});

test('patches apply only once, inside allowed paths and within size limits',()=>{
 const c=validateTestFirstContract(contract);
 const files={'preview/greeting.mjs':"return 'Hello';"};
 assert.equal(applyCandidatePatches(c,files,good)['preview/greeting.mjs'],"return lang==='ar'?'مرحبا':'Hello';");
 assert.throws(()=>applyCandidatePatches(c,files,[{...good[0],path:'test/agent-greeting-label.test.mjs'}]),/candidate_path_not_permitted/);
 assert.throws(()=>applyCandidatePatches(c,{'preview/greeting.mjs':"return 'Hello';return 'Hello';"},good),/candidate_find_not_unique/);
 assert.throws(()=>applyCandidatePatches(c,files,[{...good[0],replace:'x'.repeat(20000)}]),/invalid_candidate_patch/);
});

test('a candidate is accepted only when the locked test fails on base and the whole suite passes',()=>{
 const dir=fixture();
 try{
  const accepted=verifyTestFirstCandidate({repoDir:dir,contract,test:testFile,patches:good});
  assert.equal(accepted.accepted,true,JSON.stringify(accepted.output));
  assert.deepEqual([accepted.baseFailed,accepted.candidatePassed,accepted.suitePassed,accepted.testUnchanged],[true,true,true,true]);
  // A patch that breaks an existing test is rejected even though the locked test passes.
  const breaking=verifyTestFirstCandidate({repoDir:dir,contract,test:testFile,patches:[{path:'preview/greeting.mjs',find:"return 'Hello';",replace:"return 'مرحبا';"}]});
  assert.equal(breaking.candidatePassed,true);assert.equal(breaking.suitePassed,false);assert.equal(breaking.accepted,false);
  // A test that already passes on base proves nothing and is rejected.
  const trivial={...testFile,content:"import test from 'node:test';\nimport assert from 'node:assert/strict';\nimport {greet} from '../preview/greeting.mjs';\ntest('t',()=>assert.equal(typeof greet,'function'));\n"};
  const vacuous=verifyTestFirstCandidate({repoDir:dir,contract,test:trivial,patches:good});
  assert.equal(vacuous.baseFailed,false);assert.equal(vacuous.accepted,false);
  // The default runner passes no inherited environment to the tests.
  process.env.BADP_FAKE_SECRET='leak';
  try{
   writeFileSync(join(dir,'test/env.test.mjs'),"import test from 'node:test';\nimport assert from 'node:assert/strict';\ntest('no env',()=>{assert.equal(process.env.BADP_FAKE_SECRET,undefined);});\n");
   assert.equal(runNodeTests(dir,['test/env.test.mjs']).passed,true);
  }finally{delete process.env.BADP_FAKE_SECRET;}
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('preflight rejects trivial tests, syntax errors, and broken baseline before coding',()=>{
 const dir=fixture();
 try{
  const input={repoDir:dir,contract,test:testFile};
  const ready=preflightLockedTest(input);
  assert.equal(ready.ready,true,JSON.stringify(ready));
  assert.equal(ready.reason,'ready');
  assert.equal(ready.testDigest,sha256(testFile.content));
  const trivial={...testFile,content:"import test from 'node:test';\nimport assert from 'node:assert/strict';\ntest('trivial',()=>assert.ok(true));"};
  assert.equal(preflightLockedTest({...input,test:trivial}).reason,'test_already_passes');
  const syntax={...testFile,content:"import test from 'node:test';\ntest('broken',()=>{"};
  assert.equal(preflightLockedTest({...input,test:syntax}).reason,'invalid_red_test');
  const missing={...testFile,content:"import test from 'node:test';\nimport {missing} from '../preview/greeting.mjs';\ntest('missing',()=>missing());"};
  assert.equal(preflightLockedTest({...input,test:missing}).reason,'invalid_red_test');
  let calls=0;
  assert.equal(preflightLockedTest({...input,runTests:()=>{calls++;return {passed:false,assertionFailure:true};}}).reason,'base_suite_failed');
  assert.equal(calls,1);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
