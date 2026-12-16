import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {createResearchHandoff} from './research-shadow-intake.mjs';
import {planResearchPublication} from '../src/research-publication.mjs';
import {sha256} from '../src/test-first-verifier.mjs';
import {waitForPullRequestWorkflow,trustedPullRequestWorkflows} from '../src/pull-request-gate.mjs';
import {previewRuntimePaths} from '../src/workspace-preview-release.mjs';
import {rerunAfterCapacityFailure} from '../src/director-assignment.mjs';

// Trusted publication stage for approved research candidates. It runs in its
// own job with GitHub write access and the D1 token only: no model-provider
// keys, and it never executes model-authored code. The candidate was already
// verified offline (locked test fails on base, passes on candidate, full
// suite passes) and approved by an independent reviewer; here every digest
// is re-derived, then the native gate decides: PR, BADP CI and the workspace
// preview director on the exact head, merge, deploy, live verification.
const repository='bmkamel/bmk-badp';
assert.equal(process.env.GITHUB_REPOSITORY,repository);
assert.equal(process.env.GITHUB_REF,'refs/heads/main');
const run=process.env.GITHUB_RUN_ID;
assert.match(run??'',/^\d+$/);
const runUrl='https://github.com/'+repository+'/actions/runs/'+run;
const base=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const show=path=>execFileSync('git',['show',base+':'+path],{encoding:'utf8',maxBuffer:4*1024*1024});
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const summary=line=>{console.log(line);if(process.env.GITHUB_STEP_SUMMARY)writeFileSync(process.env.GITHUB_STEP_SUMMARY,line+'\n',{flag:'a'});};
const load=path=>JSON.parse(readFileSync(path,'utf8'));

async function request(url,token,method='GET',body){
 const r=await fetch(url,{method,redirect:'error',signal:AbortSignal.timeout(15000),
  headers:{Authorization:'Bearer '+token,Accept:'application/json','Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
 if(!r.ok)throw Error('api_'+method+'_'+r.status);
 return r.status===204?null:r.json();
}
const github=(endpoint,method,body,token=process.env.GH_TOKEN)=>request('https://api.github.com/repos/'+repository+endpoint,token,method,body);
const githubText=async endpoint=>{
 const r=await fetch('https://api.github.com/repos/'+repository+endpoint,{headers:{Authorization:'Bearer '+process.env.GH_TOKEN},signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw Error('api_GET_'+r.status);
 return r.text();
};
async function query(sql,...params){
 const data=await request('https://api.cloudflare.com/client/v4/accounts/bae249433042911808956a8d6f145ba2/d1/database/c52bcd53-f510-4340-9a96-30eef4127345/query',process.env.CF_TOKEN,'POST',{sql,params});
 assert.ok(data.success&&data.result[0]?.success);
 return data.result[0].results;
}
async function assertNotPaused(){
 assert.notEqual(process.env.BADP_ENGINEERING_PAUSED,'true','emergency stop');
 assert.equal((await query('SELECT paused FROM engineering_control WHERE id=1'))[0]?.paused,0,'emergency stop');
}

const [proposalFile,verificationFile,reviewFile]=process.argv.slice(2);
assert.ok(proposalFile&&verificationFile&&reviewFile,'usage: research-publish.mjs <proposal> <verification> <review>');
const proposed=load(proposalFile),verified=load(verificationFile),reviewed=load(reviewFile);
if(proposed.status!=='proposed'||verified.status!=='verified'||reviewed.status!=='reviewed'||!reviewed.handoff){
 summary('Research publish: no approved handoff; nothing published.');
 process.exit(0);
}
const proposal=proposed.proposal,evidence=verified.evidence,review=reviewed.review,gap=proposed.researchGap;
// Re-derive the handoff from the registered plan; a forged or stale bundle
// does not match and stops here, before any write.
const handoff=createResearchHandoff({base,run,gap,proposal,evidence,review,digest:sha256});
if(!handoff||JSON.stringify(handoff)!==JSON.stringify(reviewed.handoff)){
 summary('Research publish: handoff does not re-derive from the registered plan; held.');
 process.exit(0);
}
await assertNotPaused();
const currentMain=(await github('/git/ref/heads/main')).object.sha;
const openPullRequests=await github('/pulls?state=open&per_page=100');
let plan;
try{
 const sources=Object.fromEntries(proposal.contract.allowedPaths.map(path=>[path,show(path)]));
 plan=planResearchPublication({base,currentMain,paused:process.env.BADP_ENGINEERING_PAUSED==='true',
  proposal,evidence,review,handoff,sources,openPullRequests,
  existingBranches:openPullRequests.map(pr=>pr.head?.ref).filter(Boolean)});
}catch(error){
 // Stale, duplicate or invalid candidates are a graceful hold: the next
 // research cycle re-derives work from the new revision.
 summary('Research publish: held ('+String(error?.message??error).slice(0,120)+'); nothing published.');
 process.exit(0);
}
const contract=plan.contract;
const current=await github('/git/commits/'+base);
const tree=await github('/git/trees','POST',{base_tree:current.tree.sha,
 tree:Object.entries(plan.files).map(([path,content])=>({path,mode:'100644',type:'blob',content}))});
const actor={name:'BADP Engineering',email:'41898282+github-actions[bot]@users.noreply.github.com',date:current.committer.date};
const commit=await github('/git/commits','POST',{tree:tree.sha,parents:[base],author:actor,committer:actor,
 message:'BADP research: '+contract.id});
await github('/git/refs','POST',{ref:'refs/heads/'+plan.branch,sha:commit.sha});
const appToken=process.env.GH_PR_TOKEN;
assert.ok(appToken,'publish: the BADP GitHub App token is required so PR checks run');
const body=['Autonomous research candidate from run '+runUrl+'.','',
 '- Gap: '+gap+' (registered low-risk contract '+contract.id+' at '+base+').',
 '- Objective: '+contract.objective,
 '- Verification: locked test '+contract.testPath+' ('+plan.testDigest.slice(0,12)+') failed on base, passed on candidate, full suite passed offline with no network or credentials.',
 '- Independent review: '+plan.reviewer.provider+'/'+plan.reviewer.model+' approved; proposal digest '+plan.proposalDigest.slice(0,12)+'.',
 '- Approval quorum: '+plan.approval.approvals.join(' + ')+' (implementer '+plan.approval.implementer+' and test author '+plan.approval.testAuthor+' excluded); publisher '+plan.approval.publisher+(plan.approval.legacyFallback?' (legacy handoff fallback)':'')+'.',
 '- Gate: BADP CI and, for preview runtime paths, the independent workspace preview director must pass on this exact head before merge and deploy.'].join('\n');
const pr=await request('https://api.github.com/repos/'+repository+'/pulls',appToken,'POST',
 {head:plan.branch,base:'main',title:'BADP research: '+contract.id,body});
summary('Research publish: opened PR #'+pr.number+' for '+contract.id+' at '+commit.sha);
try{
 const runs=sha=>github('/actions/runs?head_sha='+sha+'&event=pull_request&per_page=100');
 await waitForPullRequestWorkflow({commitSha:commit.sha,repository,branch:plan.branch,workflowRunsForCommit:runs,maxAttempts:60,interval:10000,pause:delay});
 if(Object.keys(plan.files).some(p=>previewRuntimePaths.includes(p))){
  const workspace=trustedPullRequestWorkflows.workspacePreview;
  const director=()=>waitForPullRequestWorkflow({commitSha:commit.sha,repository,branch:plan.branch,maxAttempts:60,interval:15000,
   workflow:workspace,workflowRunsForCommit:runs,jobsForRun:(id,attempt)=>github('/actions/runs/'+id+'/attempts/'+attempt+'/jobs'),pause:delay});
  try{await director();}catch(error){
   if(error?.message!=='required_check_failed')throw error;
   const trusted=r=>r?.name===workspace.name&&r.path===workspace.path&&r.event==='pull_request'&&r.head_sha===commit.sha&&r.head_branch===plan.branch&&
    r.repository?.full_name===repository&&r.head_repository?.full_name===repository&&Number.isSafeInteger(r.id)&&r.id>0;
   const latest=async()=>((await runs(commit.sha)).workflow_runs??[]).filter(trusted).sort((a,b)=>a.id-b.id).at(-1);
   const runRecord=await latest();
   const retried=!!runRecord&&await rerunAfterCapacityFailure({run:runRecord,jobs:(await github('/actions/runs/'+runRecord.id+'/attempts/1/jobs')).jobs,
    jobLog:id=>githubText('/actions/jobs/'+id+'/logs'),
    rerun:()=>github('/actions/runs/'+runRecord.id+'/rerun-failed-jobs','POST').catch(e=>{if(!(e instanceof SyntaxError))throw e;})});
   if(!retried)throw error;
   summary('Workspace director stopped for runner capacity before reviewing; rerunning it once on the same head.');
   let started=false;
   for(let i=0;i<30&&!started;i++){await delay(10000);started=((await latest())?.run_attempt??1)>1;}
   if(!started)throw error;
   await director();
  }
 }
 assert.equal((await github('/git/ref/heads/main')).object.sha,base,'stale_base');
 const record=await github('/pulls/'+pr.number);
 assert.equal(record.head.sha,commit.sha,'PR head changed during review');
 await assertNotPaused();
}catch(error){
 // A candidate that cannot merge on this exact base must not linger as an
 // open PR blocking dedup forever; close it and drop the branch so the next
 // cycle can re-derive the work from the new revision.
 const code=String(error?.message??error).slice(0,120);
 await github('/pulls/'+pr.number,'PATCH',{state:'closed'}).catch(()=>{});
 await github('/git/refs/heads/'+plan.branch,'DELETE').catch(()=>{});
 summary('Research publish: PR #'+pr.number+' held ('+code+'); closed without merge.');
 process.exit(0);
}
const merged=(await github('/pulls/'+pr.number+'/merge','PUT',{sha:commit.sha,merge_method:'squash'})).sha;
assert.match(merged,/^[a-f0-9]{40}$/);
summary('Research publish: merged PR #'+pr.number+' as '+merged+'; deploying.');
await github('/actions/workflows/preview-deploy.yml/dispatches','POST',{ref:'main'});
let live=null;
for(let i=0;i<60&&!live;i++){
 await delay(10000);
 const r=await fetch('https://badp-r1-preview.bmkamel.workers.dev/api/health?research='+run,{cache:'no-store',signal:AbortSignal.timeout(8000)}).catch(()=>null);
 const health=r?.ok?await r.json().catch(()=>null):null;
 if(health?.sourceSha===merged)live=health;
}
assert.ok(live,'deployed revision not verified');
await query("UPDATE research_proposals SET decision='deployed',last_seen=unixepoch(),evidence=json_set(evidence,'$.pr',?,'$.mergeSha',?) WHERE gap=? AND base_sha=? AND decision='qualification_required'",pr.number,merged,gap,base)
 .catch(error=>summary('Research publish: deployed, but proposal record update failed ('+String(error?.message??error).slice(0,80)+').'));
// Office truth: a shipped bot publication must appear in agent_activity too,
// otherwise the control room shipped count never moves for research lanes.
await query("INSERT INTO agent_activity(role_id,run_id,task,phase,state,summary,ended_at) VALUES ('release-verifier',?,?,'publish','done',?,unixepoch())",
 run,gap,'Shipped PR #'+pr.number+' as '+merged.slice(0,8)+'; deployment verified')
 .catch(error=>summary('Research publish: deployed, but office activity record failed ('+String(error?.message??error).slice(0,80)+').'));
await query(`INSERT INTO bot_publications(pr,merge_sha,gap,contract,title,run_id,merged_at,deployed_at)
 VALUES (?,?,?,?,?,?,unixepoch(),unixepoch()) ON CONFLICT(pr) DO UPDATE SET merge_sha=excluded.merge_sha,deployed_at=excluded.deployed_at`,
 pr.number,merged,gap,contract.id,'BADP research: '+contract.id,run)
 .catch(error=>summary('Research publish: changelog record failed ('+String(error?.message??error).slice(0,80)+'); seed/office evidence still applies.'));
summary('Research publish: deployed '+merged+' from PR #'+pr.number+'; live sourceSha verified.');
// Start the next cycle immediately; schedule and workflow_run triggers are
// the backstop, and every gate re-checks pause, quota and base.
try{
 await github('/actions/workflows/director-assignments.yml/dispatches','POST',{ref:'main'});
 summary('Next director cycle dispatched.');
}catch(error){
 summary('Next cycle not dispatched ('+String(error?.message??error).slice(0,120)+'); the schedule will start it.');
}

