import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdtempSync,chmodSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {officeEvidenceKind,officeEvidencePath,officeEvidenceProposal,officeEvidencePresent} from '../src/office-evidence-contract.mjs';
import {directorEvidenceKind,directorEvidencePath,directorEvidenceFixture,directorEvidencePresent} from '../src/director-evidence-contract.mjs';
import {dashboardTaskContract,materializeDashboardCandidate,verifyDashboardCandidate} from '../src/dashboard-task-engineering.mjs';

const base=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const image=readFileSync(new URL('./locale-image.txt',import.meta.url),'utf8').trim();
assert.match(image,/^node@sha256:[a-f0-9]{64}$/);
const pull=()=>execFileSync('docker',['pull',image],{stdio:'inherit',timeout:90000});

// Copy the immutable tracked tree and only overlay the independently
// materialized candidate. This preserves transitive module dependencies,
// without mounting the checkout, .git, runner temp, or its credentials.
function officeSandbox(candidates,testFiles){
 const snapshot=mkdtempSync(join(tmpdir(),'badp-office-sandbox-'));
 try{
  const archive=execFileSync('git',['archive','--format=tar',base],{maxBuffer:64*1024*1024,timeout:20000});
  execFileSync('tar',['-xf','-','-C',snapshot],{input:archive,timeout:20000});
  for(const [path,content] of Object.entries(candidates))writeFileSync(join(snapshot,path),content);
  chmodSync(snapshot,0o755);
  pull();
  execFileSync('docker',['run','--rm','--network','none','--read-only','--cap-drop','ALL',
   '--security-opt','no-new-privileges','--user','65534:65534','--pids-limit','64','--memory','256m','--cpus','1',
   '--tmpfs','/tmp:rw,nosuid,nodev,size=64m',
   '--mount','type=bind,source='+snapshot+',target=/repo,readonly',
   '--workdir','/repo',image,'node','--test',...testFiles.map(path=>'/repo/'+path)],{stdio:'inherit',timeout:30000});
 }finally{rmSync(snapshot,{recursive:true,force:true});}
}

// PR CI must execute the very same sandbox as the live assignment, on a
// candidate derived from the current tracked source, before merging.
if(process.argv[2]==='--office-fixture'){
 const source=execFileSync('git',['show',base+':'+officeEvidencePath],{encoding:'utf8'});
 const candidate=officeEvidencePresent(source)?source:materializeDashboardCandidate(officeEvidenceKind,{[officeEvidencePath]:source},officeEvidenceProposal(source))[officeEvidencePath];
 assert.ok(verifyDashboardCandidate(officeEvidenceKind,{[officeEvidencePath]:candidate}));
 const route=execFileSync('git',['show',base+':'+directorEvidencePath],{encoding:'utf8'});
 const routeCandidate=directorEvidencePresent(route)?route:materializeDashboardCandidate(directorEvidenceKind,{[directorEvidencePath]:route},directorEvidenceFixture())[directorEvidencePath];
 assert.ok(verifyDashboardCandidate(directorEvidenceKind,{[directorEvidencePath]:routeCandidate}));
 officeSandbox({[officeEvidencePath]:candidate,[directorEvidencePath]:routeCandidate},['test/office-release-evidence.test.mjs','test/director-evidence-contract.test.mjs']);
 process.exit(0);
}

const task=JSON.parse(readFileSync(process.env.RUNNER_TEMP+'/engineering-candidate.json','utf8'));
const contract=dashboardTaskContract(task.kind);
if(!contract||task.pr)process.exit(0);
assert.equal(task.base,base);
const sources=Object.fromEntries(contract.files.map(path=>[path,execFileSync('git',['show',base+':'+path],{encoding:'utf8'})]));
const expected=materializeDashboardCandidate(task.kind,sources,task.proposal);
assert.ok(verifyDashboardCandidate(task.kind,expected));
for(const path of contract.files){
 assert.equal(readFileSync(path,'utf8'),expected[path]);
 execFileSync(process.execPath,['--check',path],{stdio:'inherit',timeout:5000});
}
if(task.kind===officeEvidenceKind){
 officeSandbox({[officeEvidencePath]:expected[officeEvidencePath]},['test/office-release-evidence.test.mjs']);
 process.exit(0);
}
if(task.kind===directorEvidenceKind){
 officeSandbox({[directorEvidencePath]:expected[directorEvidencePath]},['test/director-evidence-contract.test.mjs']);
 process.exit(0);
}
if(task.kind==='dashboard-quota-transparency'){
 officeSandbox({
  'preview/engineering.mjs':expected['preview/engineering.mjs'],
  'preview/chat-page.mjs':expected['preview/chat-page.mjs'],
 },['test/locale-engineering.test.mjs']);
}
pull();
const ui=readFileSync('preview/chat-page.mjs','utf8');
const harness=`import assert from 'node:assert/strict';
const chunks=[];for await(const chunk of process.stdin)chunks.push(chunk);
const module=await import('data:text/javascript;base64,'+Buffer.concat(chunks).toString('base64'));
assert.equal(typeof module.chatPage,'function');
assert.match(module.chatPage('ar','dark'),/dir="rtl"/);
assert.match(module.chatPage('en','light'),/dir="ltr"/);
assert.match(module.chatScript,/Last updated|Attempts/);
assert.match(module.chatScript,/آخر تحديث|المحاولات/u);
assert.equal(process.getuid(),65534);
console.log('Dashboard behavior verified in offline, unprivileged container');`;
execFileSync('docker',['run','--rm','-i','--network','none','--read-only','--cap-drop','ALL',
 '--security-opt','no-new-privileges','--user','65534:65534','--pids-limit','64','--memory','128m','--cpus','1',
 image,'node','--input-type=module','-e',harness],{input:ui,stdio:['pipe','inherit','inherit'],timeout:30000});
