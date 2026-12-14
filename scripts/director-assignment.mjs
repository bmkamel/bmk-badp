import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {discoverDashboardOpportunities} from '../src/dashboard-opportunity-discovery.mjs';
import {generateDashboardCandidate,dashboardTaskContract} from '../src/dashboard-task-engineering.mjs';
import {planAssignment,researchAssignment,checkCandidate,assignmentRoles,activeAssignmentSeconds,nextCycleHourlyCap,rerunAfterCapacityFailure} from '../src/director-assignment.mjs';
import {createUsageRecorder} from '../src/model-queue-schedule.mjs';
import {groqFreePlanVerified} from '../src/provider-readiness.mjs';
import {waitForPullRequestWorkflow,trustedPullRequestWorkflows} from '../src/pull-request-gate.mjs';
import {previewRuntimePaths} from '../src/workspace-preview-release.mjs';

// One stage of a direct director assignment per invocation. Each workflow job
// runs exactly one stage with only the credentials that stage needs.
const repository='bmkamel/bmk-badp';
assert.equal(process.env.GITHUB_REPOSITORY,repository);
assert.equal(process.env.GITHUB_REF,'refs/heads/main');
const stage=process.argv[2];
const run=process.env.GITHUB_RUN_ID;
assert.match(run??'',/^\d+$/);
const temp=process.env.RUNNER_TEMP;
const files={plan:temp+'/assignment.json',research:temp+'/research.json',candidate:temp+'/candidate.json'};
const runUrl='https://github.com/'+repository+'/actions/runs/'+run;
const base=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const show=path=>execFileSync('git',['show',base+':'+path],{encoding:'utf8',maxBuffer:4*1024*1024});
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const output=(key,value)=>process.env.GITHUB_OUTPUT&&writeFileSync(process.env.GITHUB_OUTPUT,key+'='+value+'\n',{flag:'a'});
const summary=line=>{console.log(line);if(process.env.GITHUB_STEP_SUMMARY)writeFileSync(process.env.GITHUB_STEP_SUMMARY,line+'\n',{flag:'a'});};

async function request(url,token,method='GET',body){
 const r=await fetch(url,{method,redirect:'error',signal:AbortSignal.timeout(15000),
  headers:{Authorization:'Bearer '+token,Accept:'application/json','Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
 if(!r.ok)throw Error('api_'+method+'_'+r.status);
 return r.status===204?null:r.json();
}
const githubText=async endpoint=>{
 const r=await fetch('https://api.github.com/repos/'+repository+endpoint,{headers:{Authorization:'Bearer '+process.env.GH_TOKEN},signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw Error('api_GET_'+r.status);
 return r.text();
};
const github=(endpoint,method,body,token=process.env.GH_TOKEN)=>request('https://api.github.com/repos/'+repository+endpoint,token,method,body);
async function query(sql,...params){
 const data=await request('https://api.cloudflare.com/client/v4/accounts/bae249433042911808956a8d6f145ba2/d1/database/c52bcd53-f510-4340-9a96-30eef4127345/query',process.env.CF_TOKEN,'POST',{sql,params});
 assert.ok(data.success&&data.result[0]?.success);
 return data.result[0].results;
}
const d1={prepare:sql=>({bind:(...params)=>({run:async()=>{
 const data=await request('https://api.cloudflare.com/client/v4/accounts/bae249433042911808956a8d6f145ba2/d1/database/c52bcd53-f510-4340-9a96-30eef4127345/query',process.env.CF_TOKEN,'POST',{sql,params});
 return {meta:data.result[0].meta};}})})};
const advance=(id,status,owner,fields={})=>{
 const keys=Object.keys(fields);
 return query('UPDATE director_assignments SET status=?,stage_owner=?,updated_at=unixepoch()'+keys.map(k=>','+k+'=?').join('')+' WHERE id=?',status,owner,...keys.map(k=>fields[k]),id);
};
const load=path=>JSON.parse(readFileSync(path,'utf8'));

if(stage==='assign'){
 if((await github('/commits/main')).sha!==base){summary('Director: superseded revision, nothing assigned.');process.exit(0);}
 const active=await query("SELECT id,kind,status,stage_owner FROM director_assignments WHERE status NOT IN ('deployed','blocked') AND created_at>unixepoch()-?",activeAssignmentSeconds);
 if(active.length){summary('Director: assignment '+active[0].id+' ('+active[0].kind+') is still at '+active[0].status+' with '+active[0].stage_owner+'.');process.exit(0);}
 const open=await github('/pulls?state=open&per_page=100');
 // Legacy work that holds a live lease or has a PR stays with the legacy path.
 // A legacy task that is only queued (no lease, no PR) is handed to the director.
 const legacy=(await query("SELECT kind FROM engineering_model_tasks WHERE (status='running' AND lease_until>unixepoch()) OR (status IN ('queued','running') AND pr IS NOT NULL)")).map(r=>r.kind);
 const tried=(await query('SELECT kind FROM director_assignments WHERE base_sha=?',base)).map(r=>r.kind);
 const openKinds=[...open.filter(p=>p.head.ref.startsWith('badp/engineering-')).map(p=>p.title.replace(/^BADP: /,'')),...legacy,...tried];
 const plan=planAssignment({opportunities:discoverDashboardOpportunities({base,read:show}),charter:show('docs/operating-charter.md'),base,openKinds});
 if(!plan){summary('Director: no authorized task at '+base+'.');process.exit(0);}
 // Hand-off first, recorded on the legacy row (queued, or running with an expired
 // lease, and no PR), so no legacy worker can claim the same kind; nothing is deleted.
 const handed=await query("UPDATE engineering_model_tasks SET status='paused',reason=? WHERE kind=? AND pr IS NULL AND (status='queued' OR (status='running' AND lease_until<=unixepoch())) RETURNING id",'handed_to_director:'+plan.id,plan.kind);
 if(handed.length)summary('Director took over legacy task '+handed.map(r=>r.id).join(', ')+' (kept, marked paused).');
 await query('INSERT INTO director_assignments(id,kind,base_sha,branch,roles,research,status,stage_owner,run_id) VALUES (?,?,?,?,?,?,?,?,?)',
  plan.id,plan.kind,base,plan.branch,JSON.stringify(plan.roles),JSON.stringify({opportunity:plan.opportunity.id}),'assigned',assignmentRoles.research,run);
 writeFileSync(files.plan,JSON.stringify(plan));
 output('ready','true');output('id',plan.id);
 summary('Director assigned '+plan.kind+' ('+plan.id+') at '+base.slice(0,7)+': '+Object.entries(plan.roles).map(([k,v])=>k+'='+v).join(', '));
}else if(stage==='research'){
 const plan=load(files.plan);
 const research=researchAssignment(plan,{charter:show('docs/operating-charter.md'),base});
 writeFileSync(files.research,JSON.stringify(research));
 await advance(plan.id,'assigned',assignmentRoles.implementation,{research:JSON.stringify(research)});
 summary('Research ('+assignmentRoles.research+'): '+research.opportunity.title+' under '+research.policy.path+' @ '+research.policy.sha256.slice(0,12));
}else if(stage==='implement'){
 const plan=load(files.plan),research=load(files.research);
 const expected=researchAssignment(plan,{charter:show('docs/operating-charter.md'),base});
 assert.deepEqual(research,expected,'implementation: technical mandate or research changed after authorization');
 summary('Technical director ('+expected.technical.actor+'): verified delegated paths '+expected.technical.paths.join(', '));
 const sources=Object.fromEntries(plan.allowedFiles.map(p=>[p,show(p)]));
 const record=createUsageRecorder({query,owner:'assignment_id',ownerId:plan.id,run});
 const generated=await generateDashboardCandidate({kind:plan.kind,sources,opportunity:research.opportunity,db:d1,record,
  apiKey:process.env.OPENROUTER_API_KEY,groqApiKey:process.env.GROQ_API_KEY,groqFreeVerified:groqFreePlanVerified(process.env.BADP_GROQ_FREE_VERIFIED),
  cerebrasApiKey:process.env.CEREBRAS_API_KEY,workersAiToken:process.env.CLOUDFLARE_WORKERS_AI_TOKEN});
 const trail=(generated.attempts??[]).map(a=>a.provider+':'+a.outcome).join(' -> ');
 if(!generated.result){
  const capacity=(generated.attempts??[]).every(a=>['daily_quota','rate_limited'].includes(a.outcome)||/unavailable|context_limit|not_authorized/.test(a.code??''));
  await advance(plan.id,'blocked',assignmentRoles.implementation,{reason:((capacity?'all_routes_unavailable: ':'no_valid_candidate: ')+(generated.blocker??generated.reason)).slice(0,300)});
  summary('Implementation ('+assignmentRoles.implementation+') blocked: every approved route failed in this run: '+(generated.blocker??generated.reason)+'. QA still runs the suite on the base.');
  process.exit(0);
 }
 writeFileSync(files.candidate,JSON.stringify({id:plan.id,kind:plan.kind,base,provider:generated.provider,attempts:generated.attempts,proposal:generated.proposal,files:generated.result}));
 await advance(plan.id,'implemented',assignmentRoles.qa,{provider:generated.provider});
 output('ready','true');
 summary('Implementation ('+assignmentRoles.implementation+') via '+generated.provider+' in one run: '+trail);
}else if(stage==='qa'){
 const plan=load(files.plan);
 if(!existsSync(files.candidate)){summary('QA ('+assignmentRoles.qa+'): no candidate; the suite runs on the base as independent work.');process.exit(0);}
 const candidate=load(files.candidate);
 const digest=checkCandidate(candidate,plan);
 for(const [path,content] of Object.entries(candidate.files))writeFileSync(path,content);
 const changed=execFileSync('git',['diff','--name-only'],{encoding:'utf8'}).trim().split('\n').filter(Boolean).sort();
 assert.deepEqual(changed,[...plan.allowedFiles].sort(),'QA: only the assigned files may change');
 execFileSync('git',['diff','--check']);
 // The sandbox check re-materializes the proposal independently and compares.
 writeFileSync(temp+'/engineering-candidate.json',JSON.stringify({kind:candidate.kind,base,proposal:candidate.proposal}));
 output('digest',digest);
 summary('QA ('+assignmentRoles.qa+'): candidate '+digest.slice(0,12)+' changes only '+changed.join(', '));
}else if(stage==='release'){
 const plan=load(files.plan),candidate=load(files.candidate),research=load(files.research);
 assert.equal(checkCandidate(candidate,plan),process.env.QA_DIGEST,'release: candidate differs from what QA tested');
 await advance(plan.id,'qa_passed',assignmentRoles.release,{evidence:JSON.stringify({qaRun:runUrl,digest:process.env.QA_DIGEST})});
 assert.equal((await github('/git/ref/heads/main')).object.sha,base,'stale base');
 const current=await github('/git/commits/'+base);
 const tree=await github('/git/trees','POST',{base_tree:current.tree.sha,tree:plan.allowedFiles.map(path=>({path,mode:'100644',type:'blob',content:candidate.files[path]}))});
 const actor={name:'BADP Engineering',email:'41898282+github-actions[bot]@users.noreply.github.com',date:current.committer.date};
 const commit=await github('/git/commits','POST',{tree:tree.sha,parents:[base],author:actor,committer:actor,message:'BADP: '+plan.kind+' '+plan.id});
 await github('/git/refs','POST',{ref:'refs/heads/'+plan.branch,sha:commit.sha});
 const appToken=process.env.GH_PR_TOKEN;
 assert.ok(appToken,'release: the BADP GitHub App token is required so PR checks run');
 const body=['Direct director assignment '+plan.id+' ('+runUrl+').','',
  '- Director: '+plan.roles.director+' selected '+plan.kind+' at '+base+'.',
  '- Research: '+plan.roles.research+': '+research.opportunity.title+' ('+research.opportunity.requirement+'); policy '+research.policy.path+' @ '+research.policy.sha256+'.',
  '- Implementation: '+plan.roles.implementation+' via free route '+candidate.provider+'; attempts: '+candidate.attempts.map(a=>a.provider+':'+a.outcome).join(' -> ')+'.',
  '- QA: '+plan.roles.qa+': sandbox check and full suite passed on digest '+process.env.QA_DIGEST+'.',
  '- Review: BADP CI and the independent workspace preview director must pass on this exact head.',
  '- Release: '+plan.roles.release+' merges only after both, then deploys and verifies the live sourceSha.'].join('\n');
 const pr=await request('https://api.github.com/repos/'+repository+'/pulls',appToken,'POST',{head:plan.branch,base:'main',title:'BADP: '+plan.kind,body});
 await advance(plan.id,'pr_open',assignmentRoles.review,{pr:pr.number});
 summary('Release ('+assignmentRoles.release+'): opened PR #'+pr.number);
 const runs=sha=>github('/actions/runs?head_sha='+sha+'&event=pull_request&per_page=100');
 await waitForPullRequestWorkflow({commitSha:commit.sha,repository,branch:plan.branch,workflowRunsForCommit:runs,maxAttempts:60,interval:10000,pause:delay});
 const workspace=trustedPullRequestWorkflows.workspacePreview;
 const director=()=>waitForPullRequestWorkflow({commitSha:commit.sha,repository,branch:plan.branch,maxAttempts:60,interval:15000,
  workflow:workspace,workflowRunsForCommit:runs,jobsForRun:(id,attempt)=>github('/actions/runs/'+id+'/attempts/'+attempt+'/jobs'),pause:delay});
 let review=null;
 if(plan.allowedFiles.some(p=>previewRuntimePaths.includes(p)))try{review=await director();}catch(error){
  if(error?.message!=='required_check_failed')throw error;
  // Same trust filter as the gate: this repository's own pull_request run.
  const trusted=r=>r?.name===workspace.name&&r.path===workspace.path&&r.event==='pull_request'&&r.head_sha===commit.sha&&r.head_branch===plan.branch&&
   r.repository?.full_name===repository&&r.head_repository?.full_name===repository&&Number.isSafeInteger(r.id)&&r.id>0;
  const latest=async()=>((await runs(commit.sha)).workflow_runs??[]).filter(trusted).sort((a,b)=>a.id-b.id).at(-1);
  let retried=false,run;
  try{
   run=await latest();
   retried=!!run&&await rerunAfterCapacityFailure({run,jobs:(await github('/actions/runs/'+run.id+'/attempts/1/jobs')).jobs,
    jobLog:id=>githubText('/actions/jobs/'+id+'/logs'),
    // A 201 with an empty body fails to parse as JSON; that alone means accepted.
    rerun:()=>github('/actions/runs/'+run.id+'/rerun-failed-jobs','POST').catch(e=>{if(!(e instanceof SyntaxError))throw e;})});
  }catch(probe){summary('Capacity rerun not possible: '+String(probe?.message??probe).slice(0,120));throw error;}
  if(!retried)throw error;
  summary('Workspace director stopped for runner capacity before reviewing; rerunning it once on the same head.');
  // Wait until GitHub shows the new attempt, so the gate never reads the old verdict.
  let started=false;
  for(let i=0;i<30&&!started;i++){await delay(10000);started=((await latest())?.run_attempt??1)>1;}
  if(!started)throw error;
  review=await director();
 }
 assert.equal((await github('/git/ref/heads/main')).object.sha,base,'base changed during review');
 const record=await github('/pulls/'+pr.number);
 assert.equal(record.head.sha,commit.sha,'PR head changed during review');
 const merged=(await github('/pulls/'+pr.number+'/merge','PUT',{sha:commit.sha,merge_method:'squash'})).sha;
 assert.match(merged,/^[a-f0-9]{40}$/);
 await advance(plan.id,'merged',assignmentRoles.release,{merge_sha:merged});
 // A merge by the workflow token does not start push workflows; dispatch the existing deploy.
 await github('/actions/workflows/preview-deploy.yml/dispatches','POST',{ref:'main'});
 let live=null;
 for(let i=0;i<60&&!live;i++){
  await delay(10000);
  const r=await fetch('https://badp-r1-preview.bmkamel.workers.dev/api/health?director='+run,{cache:'no-store',signal:AbortSignal.timeout(8000)}).catch(()=>null);
  const health=r?.ok?await r.json().catch(()=>null):null;
  if(health?.sourceSha===merged)live=health;
 }
 assert.ok(live,'deployed revision not verified');
 const evidence={assignment:plan.id,kind:plan.kind,roles:plan.roles,pr:pr.number,mergeSha:merged,provider:candidate.provider,attempts:candidate.attempts,
  qaDigest:process.env.QA_DIGEST,run:runUrl,review:review&&{workflow:review.name,run:'https://github.com/'+repository+'/actions/runs/'+review.runId,attempt:review.runAttempt},deployment:{url:'https://badp-r1-preview.bmkamel.workers.dev/api/health',sourceSha:live.sourceSha}};
 await advance(plan.id,'deployed',assignmentRoles.release,{evidence:JSON.stringify(evidence)});
 summary('Deployed '+merged+' from PR #'+pr.number+'; live sourceSha verified at https://badp-r1-preview.bmkamel.workers.dev/api/health');
 // The deploy above was dispatched by the workflow token, which may not start
 // the workflow_run trigger, so the director queues its own next cycle. A second
 // pending run collapses into one (same concurrency group); the assign job still
 // honours BADP_ENGINEERING_PAUSED and idles when no authorized task is left.
 // At most nextCycleHourlyCap releases per hour chain directly; the cron picks up after.
 try{
  const recent=(await query("SELECT COUNT(*) AS n FROM director_assignments WHERE status='deployed' AND updated_at>unixepoch()-3600"))[0]?.n??0;
  if(recent>=nextCycleHourlyCap)summary('Next cycle left to the schedule: '+recent+' releases in the last hour.');
  else{await github('/actions/workflows/director-assignments.yml/dispatches','POST',{ref:'main'});summary('Next director cycle dispatched.');}
 }catch(error){summary('Next cycle not dispatched ('+String(error?.message??error).slice(0,120)+'); the schedule will start it.');}
}else if(stage==='block'){
 if(!existsSync(files.plan))process.exit(0);
 const plan=load(files.plan);
 // Keep the PR link and evidence; record where the run stopped.
 await query("UPDATE director_assignments SET status='blocked',reason=?,updated_at=unixepoch() WHERE id=? AND status NOT IN ('deployed','blocked','merged')",'workflow_failure '+runUrl,plan.id);
 // A merged change whose deploy is unverified keeps holding the director.
 await query("UPDATE director_assignments SET reason=?,updated_at=unixepoch() WHERE id=? AND status='merged'",'deploy_unverified '+runUrl,plan.id);
}else throw Error('invalid_stage');
