import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {discoverDashboardOpportunities} from '../src/dashboard-opportunity-discovery.mjs';
import {editSendAnchor,materializeDashboardCandidate} from '../src/dashboard-task-engineering.mjs';
import {planAssignment,researchAssignment,checkCandidate,assignmentRoles,assertDistinctRoster} from '../src/director-assignment.mjs';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
// A fixture base where the mobile edit button gap is open, so the test does not
// depend on gaps that the director may already have closed in the live tree.
const fixtureRead=path=>path==='preview/chat-page.mjs'?read(path).split('\n').filter(l=>!l.includes('#workspace-edit-send { width: 100%')).join('\n'):read(path);
const base='d'.repeat(40);
const charter=read('docs/operating-charter.md');
const opportunities=discoverDashboardOpportunities({base,read:fixtureRead});
const id='0b0e0f00-0000-4000-8000-000000000001';

test('the product manager assigns one authorized task with five distinct roster roles and one branch',()=>{
 assert.equal(assertDistinctRoster(),true);
 const plan=planAssignment({opportunities,charter,base,id});
 assert.ok(plan,'an eligible task exists on the current repository');
 assert.equal(plan.roles.director,'product-owner');
 assert.ok(!Object.values(plan.roles).includes('company-director'),'no separate GM approval for routine assignment');
 assert.match(plan.branch,/^badp\/engineering-[a-f0-9-]{36}$/,'the branch the trusted PR gate accepts');
 assert.equal(new Set(Object.values(plan.roles)).size,Object.keys(plan.roles).length);
 assert.notEqual(plan.roles.implementation,plan.roles.review,'an author never reviews its own change');
 assert.notEqual(plan.roles.implementation,plan.roles.release);
 assert.equal(planAssignment({opportunities,charter,base,id,openKinds:[plan.kind]})?.kind===plan.kind,false,'a task with an open PR is not assigned twice');
 assert.equal(planAssignment({opportunities,charter:'no owner policy',base,id}),null,'no permit without the owner charter');
 const kinds=[];let excluded=[];for(let p;(p=planAssignment({opportunities,charter,base,id,openKinds:excluded}));){kinds.push(p.kind);excluded=[...excluded,p.kind];}
 assert.ok(!kinds.includes('dashboard-preview-adaptive-height')&&!kinds.includes('dashboard-mobile-send-affordance')&&!kinds.includes('dashboard-mobile-task-links'),'gated native and competitive kinds stay on their own path');
});

test('research re-derives the permit; QA accepts only the assigned files',()=>{
 const plan=JSON.parse(JSON.stringify(planAssignment({opportunities,charter,base,id})));
 const research=researchAssignment(plan,{charter,base});
 assert.equal(research.base,base);assert.match(research.policy.sha256,/^[a-f0-9]{64}$/);
 assert.throws(()=>researchAssignment({...plan,kind:'dashboard-data-freshness'},{charter,base}),/assignment_authorization_invalid/);
 assert.throws(()=>researchAssignment(plan,{charter,base:'e'.repeat(40)}),/assignment_authorization_invalid/);
 const file=plan.allowedFiles[0];
 const candidate={id:plan.id,kind:plan.kind,base,files:Object.fromEntries(plan.allowedFiles.map(p=>[p,fixtureRead(p)+'\n']))};
 assert.match(checkCandidate(candidate,plan),/^[a-f0-9]{64}$/);
 assert.throws(()=>checkCandidate({...candidate,files:{...candidate.files,'preview/auth.mjs':'x'}},plan),/candidate_paths_outside_assignment/);
 assert.throws(()=>checkCandidate({...candidate,base:'f'.repeat(40)},plan),/candidate_mismatch/);
 assert.ok(file.startsWith('preview/'));
});

const workflow=read('.github/workflows/director-assignments.yml');
const job=name=>{const start=workflow.indexOf('\n  '+name+':\n');assert.ok(start>0,name);const rest=workflow.slice(start+1);const next=rest.slice(3).search(/\n  [a-z-]+:\n/);return next<0?rest:rest.slice(0,next+3);};
const secrets=text=>[...text.matchAll(/secrets\.([A-Z_0-9]+)/g)].map(m=>m[1]).sort();

test('each stage runs with only the access it needs (verified on the actual workflow)',()=>{
 assert.match(workflow,/\npermissions: \{\}\n/,'nothing is granted by default');
 assert.ok(!/admin|write-all|permissions: write/.test(workflow),'no blanket permission');
 assert.deepEqual([...new Set(secrets(job('assign')))],['CEREBRAS_API_KEY','CLOUDFLARE_API_TOKEN','CLOUDFLARE_WORKERS_AI_TOKEN','GROQ_API_KEY','OPENROUTER_API_KEY','OPENROUTER_API_KEY_2']);
 for(const line of job('assign').split('\n').filter(l=>/secrets\.(?:CEREBRAS|GROQ|OPENROUTER|CLOUDFLARE_WORKERS_AI)/.test(l))){
  assert.match(line,/_CONFIGURED:.*secrets\.[A-Z_0-9]+ != ''/,'only boolean presence reaches the assignment stage');
 }
 assert.deepEqual(secrets(job('research')),['CLOUDFLARE_API_TOKEN']);
 assert.deepEqual(secrets(job('implement')),['CEREBRAS_API_KEY','CLOUDFLARE_API_TOKEN','CLOUDFLARE_WORKERS_AI_TOKEN','GROQ_API_KEY','OPENROUTER_API_KEY','OPENROUTER_API_KEY_2']);
 assert.deepEqual(secrets(job('qa')),[],'QA gets no secrets');
 assert.deepEqual(secrets(job('release')),['BADP_GITHUB_APP_PRIVATE_KEY','CLOUDFLARE_API_TOKEN']);
 for(const name of ['assign','research','implement','qa','block'])assert.ok(!/: write/.test(job(name)),name+' cannot write to GitHub');
 assert.match(job('release'),/contents: write\n\s+pull-requests: write\n\s+actions: write/);
 assert.ok(!/secrets\.(?:CEREBRAS|GROQ|OPENROUTER|CLOUDFLARE_WORKERS_AI)/.test(job('release')),'release never sees provider keys');
 assert.match(job('release'),/permission-contents: read\n\s+permission-pull-requests: write/,'the App token can only open PRs');
 assert.ok(!/git push|ref:'refs\/heads\/main'|git\/refs\/heads\/main/.test(read('scripts/director-assignment.mjs'))&&/ref:'refs\/heads\/'\+plan\.branch/.test(read('scripts/director-assignment.mjs')),'no direct push to main; changes land only by merging a reviewed PR');
});

test('release waits for BADP CI and the independent workspace director on the exact head, then verifies the deployed sha',()=>{
 const script=read('scripts/director-assignment.mjs');
 assert.match(script,/waitForPullRequestWorkflow\(\{commitSha:commit\.sha/);
 assert.match(script,/const workspace=trustedPullRequestWorkflows\.workspacePreview;/);assert.match(script,/workflow:workspace,/);
 assert.match(script,/merge_method:'squash'/);
 assert.match(script,/health\?\.sourceSha===merged/);
 assert.match(workflow,/workflows: \['BADP Preview Deploy'\]/,'recurs after each deploy');
 assert.match(workflow,/cron: /,'and on a schedule');
 const deployed=script.indexOf("advance(plan.id,'deployed'");
 const next=script.indexOf("/actions/workflows/director-assignments.yml/dispatches");
 assert.ok(deployed>0&&next>deployed,'the next cycle starts only after a verified deploy');
 assert.match(workflow,/cancel-in-progress: false/,'the next cycle queues instead of cancelling this one');
 assert.match(script,/nextCyclePlan\(\{deployedAt,now:Number\(clock\.now\)\}\)/,'the chain is capped per hour');
 const tail=script.slice(next-120,next+400);
 assert.match(tail,/^\s*try\{\n\s*await github\('\/actions\/workflows\/director-assignments\.yml\/dispatches'[^\n]*\n\s*\}catch\(error\)\{summary\(/m,'a refused dispatch never fails a verified release');
});

test('the legacy queue stops intake and claims but logs the leases it still holds',()=>{
 assert.equal(JSON.parse(read('config/legacy-queue.json')).intake,'paused');
 const script=read('scripts/engineering-queue.mjs');
 const pause=script.indexOf("intake==='paused'");
 assert.ok(pause>0&&pause<script.indexOf('task=await discoverAndClaim(localCandidate)'),'the pause is checked before any discovery or claim');
 assert.match(script,/Legacy queue intake and claims paused; current work: /);
 assert.ok(!/DELETE FROM engineering_(model_tasks|queue|usage)/.test(script),'nothing is deleted');
 const director=read('scripts/director-assignment.mjs');
 assert.match(director,/SET status='paused',reason=\? WHERE kind=\? AND pr IS NULL AND \(status='queued' OR \(status='running' AND lease_until<=unixepoch\(\)\)\)/,'a queued legacy task without a PR is handed over, not deleted');
 assert.ok(!/DELETE FROM/.test(director));
 assert.ok(director.indexOf("SET status='paused'")<director.indexOf('INSERT INTO director_assignments'),'hand-off happens before the assignment is recorded');
});

test('the release reruns the workspace director once only when its runner lacked capacity',async()=>{
 const {rerunAfterCapacityFailure}=await import('../src/director-assignment.mjs');
 const run={id:7,run_attempt:1,conclusion:'failure'};
 const jobs=[{id:1,name:'independent-qa',conclusion:'success'},{id:2,name:'director-approval',conclusion:'failure'}];
 const capacity='2026-12-14T10:20:01.0Z   REVIEW_PR: 219\n2026-12-14T10:20:01.0Z ##[endgroup]\n2026-12-14T10:20:01.1Z insufficient_cpu_runner_capacity\n2026-12-14T10:20:01.2Z ##[error]Process completed with exit code 1.';
 let reruns=0;const rerun=async()=>{reruns++;};
 assert.equal(await rerunAfterCapacityFailure({run,jobs,jobLog:async id=>{assert.equal(id,2);return capacity;},rerun}),true);
 assert.equal(reruns,1);
 for(const [why,args] of [
  ['a real rejection',{run,jobs,jobLog:async()=>'Director decision: reject (scope)'}],
  ['a second attempt',{run:{...run,run_attempt:2},jobs,jobLog:async()=>capacity}],
  ['independent QA failed too',{run,jobs:[{...jobs[0],conclusion:'failure'},jobs[1]],jobLog:async()=>capacity}],
  ['no run',{run:undefined,jobs,jobLog:async()=>capacity}],
  ['independent QA timed out',{run,jobs:[{...jobs[0],conclusion:'timed_out'},jobs[1]],jobLog:async()=>capacity}],
  ['independent QA cancelled',{run,jobs:[{...jobs[0],conclusion:'cancelled'},jobs[1]],jobLog:async()=>capacity}],
  ['the director was cancelled, not stopped',{run,jobs:[jobs[0],{...jobs[1],conclusion:'cancelled'}],jobLog:async()=>capacity}],
  ['the token appears in model output',{run,jobs,jobLog:async()=>'##[endgroup]\nloading model\nreview: insufficient_cpu_runner_capacity\n##[error]Process completed with exit code 1.'}],
 ])assert.equal(await rerunAfterCapacityFailure({...args,rerun}),false,why);
 assert.equal(reruns,1,'nothing else reruns the gate');
 const script=read('scripts/director-assignment.mjs');
 assert.match(script,/if\(error\?\.message!=='required_check_failed'\)throw error;/);
 assert.match(script,/if\(!retried\)throw error;/);
});

test('release pacing preserves research and independent checks without admitting new implementation',async()=>{
 const {nextCyclePlan,nextCycleHourlyCap}=await import('../src/director-assignment.mjs');
 const now=100000;
 assert.deepEqual(nextCyclePlan({deployedAt:[now-100,now-200],now}),{dispatch:true,waitSeconds:0,recent:2});
 assert.deepEqual(nextCyclePlan({deployedAt:[now-100,now-200,now-3000],now}),{dispatch:true,waitSeconds:0,recent:3},'three releases no longer close the window');
 assert.deepEqual(nextCyclePlan({deployedAt:[now-100,now-200,now-300,now-400,now-500,now-3000],now}),{dispatch:false,waitSeconds:605,recent:6},'waits until the cap-th newest release leaves the hour');
 assert.equal(nextCyclePlan({deployedAt:[now-4000,now-5000,now-6000],now}).waitSeconds,0,'old releases do not count');
 assert.equal(nextCycleHourlyCap,6);
 const assign=workflow.slice(workflow.indexOf('  assign:'),workflow.indexOf('  research:'));
 const pace=assign.indexOf('run: node scripts/director-assignment.mjs pace');
 assert.ok(pace>0&&pace<assign.indexOf('scripts/browser-qa.mjs')&&pace<assign.indexOf('director-assignment.mjs assign'),'pace runs first');
 assert.doesNotMatch(assign,/if: steps\.pace\.outputs\.open == 'true'/,'research and checks continue at the cap');
 assert.match(assign,/RELEASE_WINDOW_OPEN: \$\{\{ steps\.pace\.outputs\.open \}\}/);
 assert.match(workflow,/cron: '\*\/10 \* \* \* \*'/,'the schedule runs every 10 minutes for continuous development');
 const script=read('scripts/director-assignment.mjs');
 assert.match(script,/SELECT unixepoch\(\) AS now/,'one clock for both sides of the window');
 const discovery=script.indexOf('Promise.all([runBatch(query,{base,run}),discoverSources()])');
 const persisted=script.indexOf('await persist(query,{proposals,sources,goals,base,run})');
 const failed=script.indexOf('if(failed.length||goals.staffing.outcomes');
 const gate=script.indexOf("if(process.env.RELEASE_WINDOW_OPEN!=='true')");
 const claim=script.indexOf('INSERT INTO director_assignments');
 assert.ok(discovery>0&&discovery<persisted&&persisted<failed&&failed<gate&&gate<claim,'research is durable even when independent checks or release pacing prevent implementation');
});

test('routine assignment can proceed without the general technical director, but never with an ineligible technical actor',()=>{
 const plan=planAssignment({opportunities,charter,base,id,technicalCapacity:{qualified:['design-systems-specialist']}});
 assert.ok(plan);
 assert.equal(plan.roles.technical,'design-systems-specialist');
 assert.equal(researchAssignment(plan,{charter,base}).technical.actor,'design-systems-specialist');
 assert.throws(()=>researchAssignment({...plan,roles:{...plan.roles,technical:plan.roles.implementation}},{charter,base}),/roles_not_distinct/);
 assert.equal(planAssignment({opportunities,charter,base,id,technicalCapacity:{qualified:[]}}),null);
});

test('director preserves deterministic reviewed transforms when provider quotas are exhausted',async()=>{
 const {directorCapacityAvailable}=await import('../src/director-assignment.mjs');
 const kind='dashboard-director-evidence-query';
 const providerKind='dashboard-mobile-send-affordance';
 const providers=['cerebras','openrouter-free','groq','workers-ai'];
 const now=86400*20801+100;
 const budgets=providers.map(provider=>({provider,requests:8}));
 assert.equal(directorCapacityAvailable(kind,{budgets,now}),true,'the registered exact transform requires no provider quota');
 assert.equal(directorCapacityAvailable(kind,{budgets:[],now,configured:[]}),true);
 assert.equal(directorCapacityAvailable('dashboard-office-release-evidence',{budgets,now,configured:[]}),true);
 assert.equal(directorCapacityAvailable('dashboard-quota-transparency',{budgets,now,configured:[]}),true);
 assert.equal(directorCapacityAvailable(providerKind,{budgets,now}),false,'model-generated work respects exhausted provider caps');
 assert.equal(directorCapacityAvailable(providerKind,{budgets:budgets.slice(1),now}),true);
 assert.equal(directorCapacityAvailable(providerKind,{budgets,now:now+86400}),false,'supplied budgets always represent the current database day');
 assert.equal(directorCapacityAvailable(providerKind,{budgets:[],now:now+86400}),true);
 assert.equal(directorCapacityAvailable(providerKind,{budgets:[],now,configured:[]}),false);
 assert.equal(directorCapacityAvailable(providerKind,{budgets:budgets.slice(1),now,configured:['groq']}),false);
 assert.equal(directorCapacityAvailable(providerKind,{budgets:budgets.slice(1),now,configured:['cerebras']}),true);
 const history=providers.map(provider=>({provider,recorded:now,outcome:'rate_limited'}));
 assert.equal(directorCapacityAvailable(providerKind,{history,now}),false);
 assert.equal(directorCapacityAvailable(providerKind,{history,now:now+901}),true);
 assert.equal(directorCapacityAvailable(providerKind,{history:providers.map(provider=>({provider,recorded:now,cost:0.01})),now}),false);
 assert.equal(directorCapacityAvailable('dashboard-mobile-send-affordance',{budgets,now,configured:[]}),false,'model generated tasks still stop without an approved provider');
 const script=read('scripts/director-assignment.mjs');
 const gate=script.indexOf('if(!directorCapacityAvailable(plan.kind,await dashboardRouting()))');
 assert.ok(gate>script.indexOf('await persist(query,{proposals,sources,goals,base,run})')&&gate<script.indexOf("await outcome('assigned',plan.id)"));
 assert.match(job('qa'),/needs\.implement\.result == 'success' && needs\.implement\.outputs\.ready == 'true'/);
 assert.match(job('qa'),/run: node scripts\/check-dashboard-sandbox\.mjs/);
 assert.match(job('qa'),/run: npm test/);
});
test('local proposal is isolated from provider and publishing credentials',()=>{
 assert.deepEqual(secrets(job('local-proposal')),[]);
 assert.doesNotMatch(job('local-proposal'),/: write/);
 assert.match(job('local-proposal'),/--director-local-proposal/);
 assert.match(job('implement'),/needs\.local-proposal\.result/);
 assert.match(read('scripts/director-assignment.mjs'),/json_extract\(research,'\$\.localProfile'\) IS NOT NULL/);
});

test('failed local generation can return to the scheduler, but downstream rejection cannot',async()=>{
 const {localGenerationBlock,triedKindsSql}=await import('../src/director-assignment.mjs');
 const {DatabaseSync}=await import('node:sqlite');
 const result={localProfile:'auto',localResult:'failure',implementResult:'skipped',qaResult:'skipped',releaseResult:'skipped'};
 assert.equal(localGenerationBlock(result),true);
 for(const change of [{localProfile:undefined},{localResult:'success'},{localResult:'cancelled'},{implementResult:'failure'},{qaResult:'failure'},{releaseResult:'failure'}])assert.equal(localGenerationBlock({...result,...change}),false);
 const db=new DatabaseSync(':memory:');
 try{
  db.exec('CREATE TABLE director_assignments(kind TEXT,base_sha TEXT,status TEXT,pr INTEGER,reason TEXT,updated_at INTEGER)');
  const put=db.prepare('INSERT INTO director_assignments VALUES (?,?,?,?,?,unixepoch()-?)');
  put.run('recover-local',base,'blocked',null,'local_generation_failed: run',901);
  put.run('recover-cloud',base,'blocked',null,'all_routes_unavailable: daily_quota',901);
  put.run('cooldown',base,'blocked',null,'local_generation_failed: run',60);
  put.run('qa-rejected',base,'blocked',null,'workflow_failure run',1000);
  put.run('with-pr',base,'blocked',23,'local_generation_failed: run',1000);
  put.run('active',base,'assigned',null,'',1000);
  assert.deepEqual(db.prepare(triedKindsSql).all(base).map(r=>r.kind),['cooldown','qa-rejected','with-pr','active']);
 }finally{db.close();}
 const script=read('scripts/director-assignment.mjs');
 assert.match(script,/query\(triedKindsSql,base\)/);
 assert.match(script,/status='assigned' AND pr IS NULL RETURNING id/);
 assert.match(script,/if\(recovered.length\)await query\("UPDATE team_requests SET assignment_id=NULL,state='eligible'/);
 assert.match(job('block'),/LOCAL_RESULT:.*needs\.local-proposal\.result/);
 assert.match(job('block'),/QA_RESULT:.*needs\.qa\.result/);
});
