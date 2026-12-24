import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {cpSync,mkdtempSync,mkdirSync,readFileSync,rmSync,writeFileSync,existsSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {tmpdir} from 'node:os';

// Test-first verification replaces one hand-written regex per task kind.
// An independent agent writes a test before implementation. The test is locked
// by digest, must fail on the base revision, must pass on the candidate, and the
// whole repository suite must still pass. Only low-risk paths are eligible.
export const lowRiskRoots=Object.freeze(['preview/','public/','docs/']);
// Authentication, the Worker entry point and governing documents stay high risk
// (blueprint section 7) and require explicit owner approval outside this lane.
export const protectedPaths=Object.freeze(['preview/auth.mjs','preview/auth-routes.mjs','preview/auth-state.mjs','preview/oauth.mjs','preview/worker.mjs',
 'docs/MASTER_BLUEPRINT.md','docs/operating-charter.md','docs/threat-model.md']);
export const testFirstLimits=Object.freeze({files:3,patches:8,findBytes:2000,replaceBytes:6000,changedBytes:9000,testBytes:8000,timeoutMs:60000});
const testPathPattern=/^test\/agent-[a-z0-9][a-z0-9-]{2,60}\.test\.mjs$/u;
const segmentPattern=/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/u;
const allowedTestImports=new Set(['node:test','node:assert','node:assert/strict','node:fs']);
const forbiddenTestSource=[/\bchild_process\b/u,/\bnode:(?:net|http|https|http2|dgram|dns|tls|worker_threads|vm|cluster|inspector)\b/u,
 /\bfetch\s*\(/u,/\bprocess\s*\.\s*(?:env|exit|kill|binding|dlopen)\b/u,/\beval\s*\(/u,/\bnew\s+Function\b/u,/\bimport\s*\(/u,/\brequire\s*\(/u,
 /\bwriteFile|appendFile|rmSync|unlink|rename|mkdir|symlink|chmod\b/u];
export const sha256=value=>createHash('sha256').update(value).digest('hex');

export function isImplementationPath(path){
 if(typeof path!=='string'||path.length>200||path.includes('\\'))return false;
 const parts=path.split('/');
 if(parts.length<2||parts.some(p=>!segmentPattern.test(p)||p==='..'||p.endsWith('.')))return false;
 if(!lowRiskRoots.some(root=>path.startsWith(root))||protectedPaths.includes(path))return false;
 return /\.(?:mjs|js|css|html|md)$/u.test(path);
}

export function validateTestFirstContract(contract){
 if(!contract||typeof contract!=='object'||Array.isArray(contract))throw Error('invalid_contract');
 const {id,title,objective,allowedPaths,acceptance,risk}=contract;
 if(typeof id!=='string'||!/^[a-z][a-z0-9-]{2,60}$/u.test(id))throw Error('invalid_contract_id');
 for(const text of [title,objective])if(typeof text!=='string'||!text.trim()||text.length>600)throw Error('invalid_contract_text');
 if(risk!=='low')throw Error('contract_not_low_risk');
 if(!Array.isArray(allowedPaths)||allowedPaths.length<1||allowedPaths.length>testFirstLimits.files||
  new Set(allowedPaths).size!==allowedPaths.length||!allowedPaths.every(isImplementationPath))throw Error('contract_path_not_permitted');
 if(!Array.isArray(acceptance)||acceptance.length<1||acceptance.length>5||acceptance.some(a=>typeof a!=='string'||!a.trim()||a.length>300))throw Error('invalid_contract_acceptance');
 return Object.freeze({id,title,objective,allowedPaths:Object.freeze([...allowedPaths]),acceptance:Object.freeze([...acceptance]),risk,testPath:'test/agent-'+id+'.test.mjs'});
}

// Defense in depth only: the test also runs offline, unprivileged and without secrets.
export function checkLockedTestSource(contract,test){
 if(!test||test.path!==contract.testPath||!testPathPattern.test(test.path)||typeof test.content!=='string'||
  !test.content.trim()||Buffer.byteLength(test.content)>testFirstLimits.testBytes)throw Error('invalid_locked_test');
 const imports=[...test.content.matchAll(/\b(?:import|export)\s[^'"`;]*?from\s*(['"])([^'"]+)\1|\bimport\s*(['"])([^'"]+)\3/gu)].map(m=>m[2]??m[4]);
 if(!imports.includes('node:test'))throw Error('locked_test_missing_runner');
 for(const spec of imports){
  if(allowedTestImports.has(spec))continue;
  const target=spec.startsWith('../')?spec.slice(3):null;
  if(!target||!contract.allowedPaths.includes(target))throw Error('locked_test_import_not_permitted');
 }
 if(forbiddenTestSource.some(pattern=>pattern.test(test.content)))throw Error('locked_test_capability_not_permitted');
 return Object.freeze({path:test.path,content:test.content,digest:sha256(test.content)});
}

export function applyCandidatePatches(contract,files,patches){
 if(!Array.isArray(patches)||patches.length<1||patches.length>testFirstLimits.patches)throw Error('invalid_candidate_patches');
 const next={...files};let changed=0;
 for(const patch of patches){
  if(!patch||typeof patch!=='object'||Object.keys(patch).length!==3||!contract.allowedPaths.includes(patch.path))throw Error('candidate_path_not_permitted');
  if(typeof patch.find!=='string'||typeof patch.replace!=='string'||!patch.find||patch.find===patch.replace||
   Buffer.byteLength(patch.find)>testFirstLimits.findBytes||Buffer.byteLength(patch.replace)>testFirstLimits.replaceBytes)throw Error('invalid_candidate_patch');
  const source=next[patch.path];
  if(typeof source!=='string')throw Error('candidate_source_missing');
  if(source.split(patch.find).length!==2)throw Error('candidate_find_not_unique');
  next[patch.path]=source.replace(patch.find,()=>patch.replace);
  changed+=Buffer.byteLength(patch.find)+Buffer.byteLength(patch.replace);
 }
 if(changed>testFirstLimits.changedBytes)throw Error('candidate_change_too_large');
 return next;
}

// Child processes receive no inherited environment: no tokens, keys or test context.
export function runNodeTests(dir,files=[]){
 const result=spawnSync(process.execPath,['--test','--test-reporter=tap',...files],{cwd:dir,encoding:'utf8',timeout:testFirstLimits.timeoutMs,maxBuffer:2*1024*1024,
  env:{PATH:'/usr/local/bin:/usr/bin:/bin',HOME:dir,NODE_ENV:'test'}});
 const output=String((result.stdout??'')+(result.stderr??''));
 const failures=Number(output.match(/^# fail (\d+)\s*$/m)?.[1]);
 const assertionFailures=(output.match(/^\s+code: 'ERR_ASSERTION'\s*$/gm)??[]).length;
 // Persist only fixed process diagnostics and bounded failing test titles.
 const diagnostics={exitCode:Number.isInteger(result.status)?result.status:null,
  processError:['ETIMEDOUT','ENOBUFS','ENOENT','EACCES'].includes(result.error?.code)?result.error.code:result.error?'other':null,
  failedTests:output.split('\n').filter(line=>/^not ok \d+ - /.test(line)).slice(0,20).map(line=>line.slice(0,180)),
  reportedFailures:Number.isFinite(failures)?failures:null};
 return {passed:result.status===0&&!result.error,assertionFailure:result.status===1&&!result.error&&failures>0&&assertionFailures===failures,output:output.slice(-4000),diagnostics};
}

function stage(repoDir,label){
 const dir=mkdtempSync(join(tmpdir(),'badp-'+label+'-'));
 cpSync(repoDir,dir,{recursive:true,filter:src=>!/(?:^|\/)(?:\.git|node_modules)(?:\/|$)/u.test(src.slice(repoDir.length))});
 return dir;
}
function write(dir,path,content){mkdirSync(dirname(join(dir,path)),{recursive:true});writeFileSync(join(dir,path),content);}

// CI exercises the same stripped repository and empty environment as the
// autonomous preflight, without generating or executing any model-authored test.
export function checkIsolatedBaseline(repoDir){
 const dir=stage(repoDir,'baseline-check');
 try{const result=runNodeTests(dir,[]);return {passed:result.passed,diagnostics:result.diagnostics};}
 finally{rmSync(dir,{recursive:true,force:true});}
}


// This gate executes only on a credential-free, network-isolated runner.
 // A syntax error, missing import, timeout, or test already passing is NOT a
 // meaningful red test. No implementation may be requested for such a test.
export function preflightLockedTest({repoDir,contract:raw,test,runTests=runNodeTests}={}){
 const contract=validateTestFirstContract(raw);
 const locked=checkLockedTestSource(contract,test);
 if(typeof repoDir!=='string'||!existsSync(join(repoDir,'package.json')))throw Error('invalid_repository');
 if(existsSync(join(repoDir,contract.testPath)))throw Error('locked_test_path_exists');
 const base=stage(repoDir,'preflight');
 try{
  const suite=runTests(base,[]);
  if(!suite.passed)return {ready:false,reason:'base_suite_failed',testDigest:locked.digest,diagnostics:suite.diagnostics??null};
  write(base,contract.testPath,locked.content);
  const result=runTests(base,[contract.testPath]);
  const unchanged=sha256(readFileSync(join(base,contract.testPath),'utf8'))===locked.digest;
  return {ready:unchanged&&!result.passed&&result.assertionFailure===true,
   reason:!unchanged?'test_changed':result.passed?'test_already_passes':result.assertionFailure===true?'ready':'invalid_red_test',
   testDigest:locked.digest};
 }finally{rmSync(base,{recursive:true,force:true});}
}

export function verifyTestFirstCandidate({repoDir,contract:raw,test,patches,runTests=runNodeTests,includeSuite=true}={}){
 const contract=validateTestFirstContract(raw);
 const locked=checkLockedTestSource(contract,test);
 if(typeof repoDir!=='string'||!existsSync(join(repoDir,'package.json')))throw Error('invalid_repository');
 if(existsSync(join(repoDir,contract.testPath)))throw Error('locked_test_path_exists');
 const sources=Object.fromEntries(contract.allowedPaths.map(path=>[path,readFileSync(join(repoDir,path),'utf8')]));
 const candidate=applyCandidatePatches(contract,sources,patches);
 const base=stage(repoDir,'base');const next=stage(repoDir,'candidate');
 try{
  write(base,contract.testPath,locked.content);
  write(next,contract.testPath,locked.content);
  for(const [path,content] of Object.entries(candidate))write(next,path,content);
  const baseline=runTests(base,[contract.testPath]);
  const targeted=runTests(next,[contract.testPath]);
  const suite=!includeSuite?{passed:true,output:'skipped_self_check'}:targeted.passed&&!baseline.passed?runTests(next,[]):{passed:false,output:'skipped'};
  // The candidate must not alter the locked test on disk while running.
  const testUnchanged=sha256(readFileSync(join(next,contract.testPath),'utf8'))===locked.digest;
  const accepted=!baseline.passed&&targeted.passed&&suite.passed&&testUnchanged;
  return Object.freeze({contract:contract.id,accepted,testDigest:locked.digest,
   baseFailed:!baseline.passed,candidatePassed:targeted.passed,suitePassed:includeSuite?suite.passed:null,suiteSkipped:!includeSuite,testUnchanged,
   candidateDigests:Object.fromEntries(Object.entries(candidate).map(([p,c])=>[p,sha256(c)])),
   // Failing test names must survive into evidence/logs: output keeps only
   // the last 1500 chars, which hid the one failing suite test behind
   // 867 passing ones and stalled diagnosis on 2026-12-22.
   suiteDiagnostics:suite.diagnostics??null,
   // When the targeted locked test fails the suite is skipped, so
   // suiteDiagnostics is null and the failing test name was lost
   // (2026-12-24 runs #622-#625: failedTests null on every verify).
   targetedDiagnostics:targeted.diagnostics??null,
   baselineDiagnostics:baseline.diagnostics??null,
   output:{baseline:baseline.output.slice(-1500),candidate:targeted.output.slice(-1500),suite:suite.output.slice(-1500)},
   candidate});
 }finally{rmSync(base,{recursive:true,force:true});rmSync(next,{recursive:true,force:true});}
}
