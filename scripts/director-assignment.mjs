import {localDirectorProfile,acceptLocalDirector} from '../src/director-local-model.mjs';
import {runBatch} from './team-batch.mjs';
import {runQualificationWork} from './qualification-work.mjs';
import {departmentReview} from './department-review.mjs';
import {reviewRequests,linkRequests} from './team-requests.mjs';
import {verifyOpenKinds,inspectRoutine} from './office-triage.mjs';
import {admissions} from './roster.mjs';
import {recordBrowserBaseline,compare,discoverSources,decisions,persist} from '../src/research-cycle.mjs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {discoverDashboardOpportunities} from '../src/dashboard-opportunity-discovery.mjs';
import {generateDashboardCandidate,dashboardTaskContract} from '../src/dashboard-task-engineering.mjs';
import {planAssignment,researchAssignment,checkCandidate,assignmentRoles,technicalDirectors,technicalMandate,activeAssignmentSeconds,nextCyclePlan,rerunAfterCapacityFailure,directorCapacityAvailable,localGenerationBlock,triedKindsSql} from '../src/director-assignment.mjs';
import {createUsageRecorder} from '../src/model-queue-schedule.mjs';
import {groqFreePlanVerified} from '../src/provider-readiness.mjs';
import {waitForPullRequestWorkflow,trustedPullRequestWorkflows} from '../src/pull-request-gate.mjs';
import {previewRuntimePaths} from '../src/workspace-preview-release.mjs';
import {hrStaffingDecision,essentialRoleIds} from '../src/roster-restructure.mjs';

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
 if(!r.ok){const detail=(await r.text().catch(()=>'')).slice(0,300).replace(/\s+/g,' ');
  throw Error('api_'+method+'_'+r.status+(detail?': '+detail:''));}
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
async function dashboardRouting(){
 const [clock]=await query('SELECT unixepoch() AS now');
 return {now:Number(clock.now),...(stage==='assign'?{configured:[['cerebras','CEREBRAS_CONFIGURED'],['openrouter-free','OPENROUTER_CONFIGURED'],['groq','GROQ_CONFIGURED'],['workers-ai','WORKERS_AI_CONFIGURED']].filter(([,key])=>process.env[key]==='true').map(([id])=>id)}:{}),history:await query("SELECT * FROM director_routes WHERE kind LIKE 'dashboard-%' AND recorded>unixepoch()-604800 ORDER BY id DESC LIMIT 256"),
  budgets:await query('SELECT provider,requests FROM ai_daily_budget WHERE day=CAST(unixepoch()/86400 AS INTEGER)')};
}
const advance=(id,status,owner,fields={})=>{
 const keys=Object.keys(fields);
 return query('UPDATE director_assignments SET status=?,stage_owner=?,updated_at=unixepoch()'+keys.map(k=>','+k+'=?').join('')+' WHERE id=?',status,owner,...keys.map(k=>fields[k]),id);
};
const load=path=>JSON.parse(readFileSync(path,'utf8'));

async function start(role,phase,task){
 await query("INSERT INTO agent_activity(role_id,run_id,task,phase,state) VALUES (?,?,?,?,'running')",role,run,task,phase);
}
async function activity(role,phase,task,summary,state='done'){
 const closed=await query("UPDATE agent_activity SET summary=?,state=?,ended_at=unixepoch() WHERE run_id=? AND role_id=? AND phase=? AND state='running' RETURNING id",summary,state,run,role,phase);
 if(closed.length)return;
 await query('INSERT INTO agent_activity(role_id,run_id,task,phase,state,summary,ended_at) VALUES (?,?,?,?,?,?,unixepoch())',role,run,task,phase,state,summary);
}
async function outcome(value,id=null){
 await query('UPDATE research_cycles SET outcome=?,assignment_id=COALESCE(?,assignment_id) WHERE run_id=?',value,id,run);
}
async function assertOperating(plan){
 const admitted=admissions();
 const roles=await query('SELECT role_id FROM agent_roles WHERE qualified=1');
 const qualified=admitted.filter(id=>roles.some(r=>r.role_id===id));
 assert.ok(Object.values(assignmentRoles).every(id=>qualified.includes(id)),'withdrawn or unverified staff');
 if(plan)assert.ok(qualified.includes(technicalMandate(plan).actor),'technical director withdrawn');
 assert.equal((await query('SELECT paused FROM engineering_control WHERE id=1'))[0]?.paused,0,'emergency stop');
 return qualified;
}

if(stage==='assign'){
 if((await github('/commits/main')).sha!==base){summary('Director: superseded revision, nothing assigned.');process.exit(0);}
 await assertOperating();
 // Discovery is independent of the role-check batch; both can use the same read-only revision.
 const [batch,sources]=await Promise.all([runBatch(query,{base,run}),discoverSources()]);
 const failed=batch.filter(item=>item.state==='failed');
 summary('Parallel verification at '+base+' · '+batch.length+' suites, '+failed.length+' failed');
 for(const item of batch)summary(item.role_id+' · '+item.summary);
 await assertOperating();
 await start('public-researcher','research','BADP discovery');
 const {goals,opportunities}=compare({sources,read:show,base,inventory:discoverDashboardOpportunities({base,read:show})});
 const charter=show('docs/operating-charter.md');
 const active=await query("SELECT id,kind,status,stage_owner FROM director_assignments WHERE status NOT IN ('deployed','blocked') AND created_at>unixepoch()-?",activeAssignmentSeconds);
 const open=await github('/pulls?state=open&per_page=100');
 // Legacy work that holds a live lease or has a PR stays with the legacy path.
 // A legacy task that is only queued (no lease, no PR) is handed to the director.
 const legacy=(await query("SELECT kind FROM engineering_model_tasks WHERE (status='running' AND lease_until>unixepoch()) OR (status IN ('queued','running') AND pr IS NOT NULL)")).map(r=>r.kind);
 const tried=(await query(triedKindsSql,base)).map(r=>r.kind);
 const openKinds=[...open.filter(p=>p.head.ref.startsWith('badp/engineering-')).map(p=>p.title.replace(/^BADP: /,'')),...legacy,...tried];
 goals.verifiedKinds=await verifyOpenKinds(query,show);
 const technicalQualified=(await assertOperating()).filter(id=>technicalDirectors.includes(id));
 const loads=await query("SELECT json_extract(roles,'$.technical') AS actor,count(*) AS n FROM director_assignments WHERE created_at>unixepoch()-3600 OR (status NOT IN ('deployed','blocked') AND created_at>unixepoch()-?) GROUP BY actor",activeAssignmentSeconds);
 const technicalCapacity={qualified:technicalQualified,load:Object.fromEntries(loads.filter(r=>technicalDirectors.includes(r.actor)).map(r=>[r.actor,Number(r.n)]))};
 goals.technicalCapacity=technicalCapacity;
 const proposals=decisions({opportunities,charter,base,openKinds,technicalCapacity});
 goals.browserBaselines=recordBrowserBaseline(proposals,{base,run,verified:process.env.BROWSER_VERIFIED_SHA});
 summary('Generated view benchmarks verified at '+base+': '+goals.browserBaselines);
 goals.staffing=await departmentReview({query,base,read:show,activity,proposals});
 goals.teamChecks={checked:batch.length,failed:failed.map(item=>item.role_id)};
 // Activate only qualified specialists for bounded research-gap exercises.
 // Same-revision results are retained; neither a baseline nor a practice
 // assignment changes the proposal decision or grants implementation access.
 const qualifiedIds=(await query('SELECT role_id FROM agent_roles WHERE qualified=1')).map(r=>r.role_id);
 // Prior outcomes from any recent revision: same-base passes carry forward,
 // ancestor passes trigger a suite re-run keyed to the current base.
 const priorQualification=await query("SELECT json_extract(findings,'$.goals.qualificationWork.outcomes') AS outcomes FROM research_cycles WHERE json_type(findings,'$.goals.qualificationWork.outcomes')='array' ORDER BY started DESC LIMIT 50");
 goals.qualificationWork=await runQualificationWork({base,proposals,activity,laneDiversity:true,
  qualified:admissions().filter(id=>qualifiedIds.includes(id)),
  previous:priorQualification.flatMap(r=>JSON.parse(r.outcomes??'[]'))});
 summary('Specialist exercises: '+goals.qualificationWork.outcomes.length+' checked; '+goals.qualificationWork.deferred.length+' deferred; independent qualification still required.');
 // HR manager (staffing-scout) staffing check each director cycle: hire
 // only on demonstrated need (queue depth / blocked duration / throughput
 // thresholds), within the headcount cap; every decision is logged with its
 // evidence to the office activity feed and the cycle goals. Logging only —
 // hiring never grants execution or approval authority by itself.
 try{
  const [blocked]=await query("SELECT COALESCE(MAX(unixepoch()-updated_at),0) AS s FROM director_assignments WHERE status='blocked'");
  const [shipped]=await query("SELECT count(*) AS n FROM director_assignments WHERE status='deployed' AND updated_at>unixepoch()-3600");
  const hr=hrStaffingDecision({
   activeHeadcount:essentialRoleIds.filter(id=>qualifiedIds.includes(id)).length,
   queueDepth:proposals.filter(p=>p.decision==='qualification_required').length+active.length,
   longestBlockedMinutes:Math.floor(Number(blocked?.s??0)/60),
   throughputPerHour:Number(shipped?.n??0)});
  goals.hrStaffing=hr;
  summary('HR staffing ('+hr.action+'): '+hr.reason+' · evidence '+JSON.stringify(hr.evidence));
  await activity('staffing-scout','plan','HR staffing check',
   'HR '+hr.action+': '+hr.reason+' · evidence '+JSON.stringify(hr.evidence));
 }catch(error){summary('HR staffing check skipped: '+String(error?.message??error).slice(0,120));}
 await persist(query,{proposals,sources,goals,base,run});
 if(failed.length||goals.staffing.outcomes.some(o=>!o.passed)){
  await outcome('blocked');
  await activity('public-researcher','research','BADP discovery','Research recorded; engineering held by failed independent checks');
  throw Error(failed.length?'team_verification_failed':'specialist_check_failed');
 }
 assert.equal((await github('/commits/main')).sha,base,'superseded during intake review');
 const inspected=await inspectRoutine(query,run,goals.verifiedKinds,proposals.length);
 if(inspected)await activity('company-director','plan','Office intake','Reviewed '+inspected+' coordination requests without changing execution permissions');
 summary('Office review: '+inspected+' routine requests inspected, '+goals.verifiedKinds.length+' previously blocked contracts satisfied at '+base);
 const requests=await reviewRequests(query,{base,run,proposals});
 const available=sources.filter(s=>!s.unavailable).length;
 const report='Research cycle '+run+': '+available+' sources, '+proposals.length+' gaps, '+proposals.filter(p=>p.decision==='qualification_required').length+' awaiting qualification';
 summary(report);
 await activity('public-researcher','research','BADP discovery',report,available?'done':'failed');
 if(process.env.RELEASE_WINDOW_OPEN!=='true'){
  await outcome(available?'research-only':'blocked');
  summary('Director: research recorded while the release window is closed; no assignment or publication.');
  process.exit(0);
 }
  if(active.length){await outcome('blocked');summary('Director: active assignment '+active[0].id);process.exit(0);}
 const approved=opportunities.filter(o=>proposals.some(p=>p.gap===o.requirement&&p.decision==='approved'));
 const requested=requests.map(r=>approved.find(o=>o.requirement===r.requirement)).find(Boolean);
 let plan=available?planAssignment({opportunities:requested?[requested]:approved,charter,base,openKinds,technicalCapacity}):null;
 if(!plan){
  const status=!available?'blocked':proposals.length?'research-only':'idle';
  await outcome(status);
  summary('Director: '+status+'; no implementation or deployment.');
  process.exit(0);
 }
 // Keep research and baseline evidence, but never claim a model task when
 // every approved route is already excluded by the production ranker.
 if(!directorCapacityAvailable(plan.kind,await dashboardRouting())){
  const profile=localDirectorProfile(plan.kind,process.env.LOCAL_PROFILE_REQUESTED);
  const [used]=await query("SELECT count(*) AS n FROM director_assignments WHERE created_at>=CAST(unixepoch()/86400 AS INTEGER)*86400 AND json_extract(research,'$.localProfile') IS NOT NULL");
  if(profile&&Number(used?.n)===0){
   plan={...plan,localProfile:profile};
   summary('Director: automatic or explicitly selected local fallback; maximum one local attempt per UTC day.');
  }else{
  await outcome('research-only');
  summary('Director: provider capacity deferred; no assignment or implementation. Existing schedule will re-evaluate capacity.');
  process.exit(0);
  }
 }
 assert.equal((await github('/commits/main')).sha,base,'superseded during research');
 await assertOperating(plan);
 await activity(assignmentRoles.director,'plan',plan.kind,'Department-approved under the R1 charter at '+base+'; periodic report to company-director');
 await outcome('assigned',plan.id);
 // Hand-off first, recorded on the legacy row (queued, or running with an expired
 // lease, and no PR), so no legacy worker can claim the same kind; nothing is deleted.
 const handed=await query("UPDATE engineering_model_tasks SET status='paused',reason=? WHERE kind=? AND pr IS NULL AND (status='queued' OR (status='running' AND lease_until<=unixepoch())) RETURNING id",'handed_to_director:'+plan.id,plan.kind);
 if(handed.length)summary('Director took over legacy task '+handed.map(r=>r.id).join(', ')+' (kept, marked paused).');
 await query('INSERT INTO director_assignments(id,kind,base_sha,branch,roles,research,status,stage_owner,run_id) VALUES (?,?,?,?,?,?,?,?,?)',
  plan.id,plan.kind,base,plan.branch,JSON.stringify(plan.roles),JSON.stringify({opportunity:plan.opportunity.id,localProfile:plan.localProfile??null}),'assigned',assignmentRoles.research,run);
 await linkRequests(query,plan);
 writeFileSync(files.plan,JSON.stringify(plan));
 output('ready','true');output('id',plan.id);output('local_profile',plan.localProfile??'');
 summary('Director assigned '+plan.kind+' ('+plan.id+') at '+base.slice(0,7)+': '+Object.entries(plan.roles).map(([k,v])=>k+'='+v).join(', '));
}else if(stage==='research'){
 const plan=load(files.plan);
 await assertOperating(plan);
 const research=researchAssignment(plan,{charter:show('docs/operating-charter.md'),base});
 await activity(research.technical.actor,'plan',plan.kind,'Verified '+research.technical.paths.join(', '));
 writeFileSync(files.research,JSON.stringify(research));
 await advance(plan.id,'assigned',assignmentRoles.implementation,{research:JSON.stringify({...research,localProfile:plan.localProfile??null})});
 summary('Research ('+assignmentRoles.research+'): '+research.opportunity.title+' under '+research.policy.path+' @ '+research.policy.sha256.slice(0,12));
}else if(stage==='implement'){
 const plan=load(files.plan),research=load(files.research);
 const expected=researchAssignment(plan,{charter:show('docs/operating-charter.md'),base});
 assert.deepEqual(research,expected,'implementation: technical mandate or research changed after authorization');
 summary('Technical director ('+expected.technical.actor+'): verified delegated paths '+expected.technical.paths.join(', '));
 const sources=Object.fromEntries(plan.allowedFiles.map(p=>[p,show(p)]));
 await assertOperating(plan);
 const routing=await dashboardRouting();
 const audit=createUsageRecorder({query,owner:'assignment_id',ownerId:plan.id,run});
 const record=async(provider,status,usage,elapsed=0)=>{
  await audit(provider,status,usage);
  await query('INSERT INTO director_routes(run_id,provider,kind,outcome,elapsed_ms,cost) VALUES (?,?,?,?,?,?)',
   run,provider,plan.kind,status,elapsed,Number.isFinite(usage?.cost)?usage.cost:null);
 };
 await start(assignmentRoles.implementation,'implement',plan.kind);
 let generated;
 if(plan.localProfile){
  // The local open-weight fallback runs on a best-effort job that can crash
  // (CPU core dump) or time out. If it produced no proposal, degrade to a
  // graceful block below instead of throwing and failing the whole cycle.
  try{
   if(!existsSync(temp+'/director-local-proposal.json'))throw Error('local_fallback_unavailable');
   generated=acceptLocalDirector({packet:load(temp+'/director-local-proposal.json'),plan,run,attempt:process.env.GITHUB_RUN_ATTEMPT,source:sources[plan.allowedFiles[0]]});
  }catch(localError){
   const code=String(localError?.message??localError).match(/^[a-z_]+$/)?.[0]??'local_fallback_unavailable';
   generated={result:undefined,reason:code,attempts:[{provider:'local-open-weight',outcome:'provider_or_validation_failure',code}]};
  }
 }else generated=await generateDashboardCandidate({routing,kind:plan.kind,sources,opportunity:research.opportunity,db:d1,record,
  apiKey:process.env.OPENROUTER_API_KEY,openRouterBackupApiKey:process.env.OPENROUTER_API_KEY_2,groqApiKey:process.env.GROQ_API_KEY,groqFreeVerified:groqFreePlanVerified(process.env.BADP_GROQ_FREE_VERIFIED),
  cerebrasApiKey:process.env.CEREBRAS_API_KEY,workersAiToken:process.env.CLOUDFLARE_WORKERS_AI_TOKEN});
 if(plan.localProfile&&generated.result)await record(generated.provider,'accepted',undefined);
 const trail=(generated.attempts??[]).map(a=>a.provider+':'+a.outcome).join(' -> ');
 if(!generated.result){
  await outcome('blocked');
  await query("UPDATE team_requests SET assignment_id=NULL,state='eligible',updated_at=unixepoch() WHERE assignment_id=?",plan.id);
  await activity(assignmentRoles.implementation,'implement',plan.kind,trail||generated.reason,'failed');
  const capacity=(generated.attempts??[]).every(a=>['daily_quota','rate_limited'].includes(a.outcome)||/unavailable|context_limit|not_authorized/.test(a.code??''));
  await advance(plan.id,'blocked',assignmentRoles.implementation,{reason:((capacity?'all_routes_unavailable: ':'no_valid_candidate: ')+(generated.blocker??generated.reason)).slice(0,300)});
  summary('Implementation ('+assignmentRoles.implementation+') blocked: every approved route failed in this run: '+(generated.blocker??generated.reason)+'. No candidate; candidate QA is not scheduled.');
  process.exit(0);
 }
 writeFileSync(files.candidate,JSON.stringify({id:plan.id,kind:plan.kind,base,provider:generated.provider,attempts:generated.attempts,proposal:generated.proposal,files:generated.result}));
 await advance(plan.id,'implemented',assignmentRoles.qa,{provider:generated.provider});
 await outcome('implemented');
 await activity(assignmentRoles.implementation,'implement',plan.kind,trail);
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
 await assertOperating(plan);
 await activity(assignmentRoles.qa,'test',plan.kind,'Sandbox and full suite passed '+process.env.QA_DIGEST);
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
  '- Technical authority: '+research.technical.actor+' verified the registered contract and allowed paths.',
  '- Implementation: '+plan.roles.implementation+' via '+(candidate.provider==='BADP-reviewed-transform'?'reviewed deterministic transform ':candidate.provider.startsWith('llama-cpp-')?'local open-weight route ':'free route ')+candidate.provider+'; attempts: '+candidate.attempts.map(a=>a.provider+':'+a.outcome).join(' -> ')+'.',
  '- QA: '+plan.roles.qa+': sandbox check and full suite passed on digest '+process.env.QA_DIGEST+'.',
  '- Review: BADP CI and the independent workspace preview director must pass on this exact head.',
  '- Release: '+plan.roles.release+' merges only after both, then deploys and verifies the live sourceSha.'].join('\n');
 const pr=await request('https://api.github.com/repos/'+repository+'/pulls',appToken,'POST',{head:plan.branch,base:'main',title:'BADP: '+plan.kind,body});
 await start(assignmentRoles.review,'review',plan.kind);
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
 await assertOperating(plan);
 await activity(assignmentRoles.review,'review',plan.kind,'Independent review and CI passed for '+commit.sha);
 await start(assignmentRoles.release,'verify',plan.kind);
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
 await outcome('deployed');
 await query("UPDATE team_requests SET state='deployed',updated_at=unixepoch() WHERE assignment_id=?",plan.id);
 await query("UPDATE engineering_intake SET status='inspected',summary=?,run_id=? WHERE id IN (SELECT intake_id FROM team_requests WHERE assignment_id=?) AND status IN ('queued','needs_scope')",JSON.stringify(['Linked deployment PR #'+pr.number]),run,plan.id);
 await query("UPDATE research_proposals SET decision='deployed' WHERE run_id=? AND gap=?",run,plan.opportunity.requirement);
 await activity(assignmentRoles.release,'verify',plan.kind,'Verified live PR #'+pr.number+' '+merged);
 summary('Deployed '+merged+' from PR #'+pr.number+'; live sourceSha verified at https://badp-r1-preview.bmkamel.workers.dev/api/health');
 // The deploy above was dispatched by the workflow token, which may not start
 // the workflow_run trigger, so the director queues its own next cycle. A second
 // pending run collapses into one (same concurrency group); the assign job still
 // honours BADP_ENGINEERING_PAUSED and idles when no authorized task is left.
 // The next run's pace stage applies the hourly release cap, so this only asks.
 try{
  await github('/actions/workflows/director-assignments.yml/dispatches','POST',{ref:'main'});summary('Next director cycle dispatched.');
 }catch(error){summary('Next cycle not dispatched ('+String(error?.message??error).slice(0,120)+'); the schedule will start it.');}
}else if(stage==='pace'){
 // Every run, whatever started it (self-dispatch, deploy, schedule), passes the
 // same hourly release cap before implementation admission. Research continues. The database
 // clock is used for both sides of the window.
 const [clock]=await query('SELECT unixepoch() AS now');
 const deployedAt=(await query("SELECT updated_at FROM director_assignments WHERE status='deployed' AND updated_at>unixepoch()-3600")).map(r=>Number(r.updated_at));
 const next=nextCyclePlan({deployedAt,now:Number(clock.now)});
 if(next.waitSeconds>0)summary('Director: hourly release cap reached ('+next.recent+' in the last hour); next window in '+next.waitSeconds+'s, research continues; the schedule resumes implementation.');
 output('open',next.waitSeconds>0?'false':'true');
}else if(stage==='block'){
 if(!existsSync(files.plan))process.exit(0);
 const plan=load(files.plan);
 await query("UPDATE research_cycles SET outcome='blocked' WHERE run_id=? AND outcome<>'deployed'",run);
 await query("UPDATE agent_activity SET state='failed',ended_at=unixepoch(),summary='Workflow failed' WHERE run_id=? AND state='running'",run);
 // Release only the request linked to a failed pre-candidate local attempt.
 // Never reopen a request with a PR, a candidate or a downstream failure.
 const localFailure=localGenerationBlock({localProfile:plan.localProfile,localResult:process.env.LOCAL_RESULT,implementResult:process.env.IMPLEMENT_RESULT,qaResult:process.env.QA_RESULT,releaseResult:process.env.RELEASE_RESULT});
 if(localFailure){
  const recovered=await query("UPDATE director_assignments SET status='blocked',reason=?,updated_at=unixepoch() WHERE id=? AND status='assigned' AND pr IS NULL RETURNING id",'local_generation_failed: '+runUrl,plan.id);
  if(recovered.length)await query("UPDATE team_requests SET assignment_id=NULL,state='eligible',updated_at=unixepoch() WHERE assignment_id=?",plan.id);
 }
 // Keep the PR link and evidence; record where the run stopped.
 await query("UPDATE director_assignments SET status='blocked',reason=?,updated_at=unixepoch() WHERE id=? AND status NOT IN ('deployed','blocked','merged')",'workflow_failure '+runUrl,plan.id);
 // A merged change whose deploy is unverified keeps holding the director.
 await query("UPDATE director_assignments SET reason=?,updated_at=unixepoch() WHERE id=? AND status='merged'",'deploy_unverified '+runUrl,plan.id);
}else throw Error('invalid_stage');
