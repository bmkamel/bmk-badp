import assert from 'node:assert/strict';
import test from 'node:test';
import {preparePreviewReview,previewFeaturePaths,previewReleasePaths,reviewWorkspacePreview} from '../src/workspace-preview-release.mjs';
import {quotaBase} from './fixtures/quota-transparency-base.mjs';
import {deterministicDashboardCandidate} from '../src/dashboard-task-engineering.mjs';
const base='a'.repeat(40),head='b'.repeat(40);
const context={pullRequest:189,base,head,qaHead:head,run:'176000',attempt:'1',changedPaths:[...previewFeaturePaths],
 patch:'feature diff',snippets:['sandbox frame','authorized preview route','worker authentication']};
test('workspace approval is exact-revision, keyless release evidence and never expands scope',async()=>{
 const result=await reviewWorkspacePreview({...context,infer:async()=> '{"verdict":"approve"}'});
 assert.equal(result.head,head);
 assert.equal(result.qaHead,head);
 assert.equal(result.decision,'approve');
 assert.equal(result.reviewOnly,true);
 assert.equal(result.pullRequest,189,'the proof names the PR it reviewed');
 assert.equal(result.scope,'private-workspace-preview');
 assert.notEqual(preparePreviewReview({...context,patch:'new patch'}).proof.featurePatchDigest,result.featurePatchDigest);
 for(const changed of [{qaHead:base},{changedPaths:[...previewFeaturePaths,'preview/auth-state.mjs']},{changedPaths:['preview/chat.mjs']},
  {changedPaths:[]},{pullRequest:0},{pullRequest:'189'}])
  await assert.rejects(reviewWorkspacePreview({...context,...changed,infer:async()=>assert.fail('bad scope got to model')}),/review_scope/);
});
test('any new same-repository PR inside the preview surface is reviewed, with a test required for runtime changes',async()=>{
 const approve=async()=> '{"verdict":"approve"}';
 for(const changedPaths of [['preview/chat.mjs','test/chat-versions.test.mjs'],['preview/chat-page.mjs','preview/chat.mjs','test/chat.test.mjs'],
  ['.github/workflows/workspace-preview-release.yml','src/workspace-preview-release.mjs','test/workspace-preview-release.test.mjs']])
  assert.equal((await reviewWorkspacePreview({...context,changedPaths,infer:approve})).decision,'approve',changedPaths.join());
 assert.ok(previewReleasePaths.includes('test/chat-versions.test.mjs'));
});
test('a rejection or ambiguous verdict is never a release approval',async()=>{
 await assert.rejects(reviewWorkspacePreview({...context,infer:async()=> '{"verdict":"reject"}'}),/director_rejected/);
 await assert.rejects(reviewWorkspacePreview({...context,infer:async()=> '{"verdict":"approve","note":"unbound"}'}),/director_verdict/);
});
test('a queue PR that only adds one CSS media rule is reviewed without a new test; anything more still needs one',async()=>{
 const approve=async()=> '{"verdict":"approve"}';
 const diff=line=>"diff --git a/preview/chat-page.mjs b/preview/chat-page.mjs\nindex 1..2 100644\n--- a/preview/chat-page.mjs\n+++ b/preview/chat-page.mjs\n@@ -516,0 +517 @@\n+"+line+"\n";
 const css='@media (max-width: 560px) { #workspace-edit-send { width: 100%; min-height: 48px; } }';
 const result=await reviewWorkspacePreview({...context,changedPaths:['preview/chat-page.mjs'],patch:diff(css),infer:approve});
 assert.equal(result.decision,'approve');
 for(const patch of [diff(css.replace('width: 100%','background: url(x)')),diff("@media (max-width: 560px) { #send { width: 100%; } } </style><script>"),
  diff(css)+"-removed line\n",diff(css)+"+"+css+"\n",diff(css).replaceAll('preview/chat-page.mjs','preview/chat.mjs')])
  await assert.rejects(reviewWorkspacePreview({...context,changedPaths:['preview/chat-page.mjs'],patch,infer:async()=>assert.fail('reached model')}),/review_scope/);
});

test('the API director never shares provider or model family with the implementer, and holds when none is left',async()=>{
 const {implementerOf,independentReviewers,reviewerRoutes,badpEngineeringBot}=await import('../src/workspace-preview-release.mjs');
 const body=route=>'Direct director assignment x.\n\n- Implementation: frontend-engineer via free route '+route+'; attempts: '+route+':accepted.\n';
 const branch='badp/engineering-'+'1'.repeat(8)+'-1111-1111-1111-'+'1'.repeat(12);
 assert.equal(implementerOf({author:badpEngineeringBot,branch,body:body('cerebras')}),'cerebras');
 assert.equal(implementerOf({author:'bmkamel',branch:'claude/x',body:''}),null,'a person wrote it');
 for(const bad of [{author:'someone',branch,body:body('cerebras')},{author:badpEngineeringBot,branch,body:'no route'},{author:badpEngineeringBot,branch,body:body('paid-route')},{author:badpEngineeringBot,branch:'claude/x',body:''}])
  assert.throws(()=>implementerOf(bad),/implementer_unknown/);
 assert.deepEqual(independentReviewers('cerebras').map(r=>r.provider),['workers-ai'],'not Cerebras, not gpt-oss');
 assert.deepEqual(independentReviewers('groq').map(r=>r.provider),['cerebras','workers-ai']);
 assert.deepEqual(independentReviewers('workers-ai').map(r=>r.provider),['cerebras','groq']);
 assert.deepEqual(independentReviewers('openrouter-free'),[],'unknown model family: held');
 assert.equal(independentReviewers(null).length,reviewerRoutes.length);
 for(const implementer of ['cerebras','groq','workers-ai'])for(const r of independentReviewers(implementer))assert.notEqual(r.provider,implementer);
 const approve=async()=> '{"verdict":"approve"}';
 const gemma=reviewerRoutes.find(r=>r.provider==='workers-ai'),qwen=reviewerRoutes.find(r=>r.provider==='cerebras');
 const result=await reviewWorkspacePreview({...context,infer:approve,reviewer:gemma,implementer:'cerebras'});
 assert.deepEqual(result.reviewer,{provider:'workers-ai',model:gemma.model,family:'gemma'});
 assert.equal(result.implementer,'cerebras');assert.equal(result.decision,'approve');
 await assert.rejects(reviewWorkspacePreview({...context,infer:approve,reviewer:qwen,implementer:'cerebras'}),/not_independent/,'same provider');
 await assert.rejects(reviewWorkspacePreview({...context,infer:approve,reviewer:{...gemma},implementer:'cerebras'}),/not_independent/,'only the listed routes');
 await assert.rejects(reviewWorkspacePreview({...context,infer:approve,reviewer:gemma}),/not_independent/,'the implementer must be known');
 let seen;await reviewWorkspacePreview({...context,infer:async({messages})=>{seen=messages;return '{"verdict":"approve"}';},reviewer:gemma,implementer:'cerebras'});
 assert.equal(JSON.parse(seen[1].content).change,context.patch,'the reviewer sees the exact diff');
});

test('a single plain CSS rule with a theme variable is in scope; anything else still needs a test',async()=>{
 const approve=async()=> '{"verdict":"approve"}';
 const diff=line=>"diff --git a/preview/chat-page.mjs b/preview/chat-page.mjs\nindex 1..2 100644\n--- a/preview/chat-page.mjs\n+++ b/preview/chat-page.mjs\n@@ -532,0 +533 @@\n+"+line+"\n";
 const rule='#allow-ai { inline-size: 24px; block-size: 24px; accent-color: var(--accent); }';
 assert.equal((await reviewWorkspacePreview({...context,changedPaths:['preview/chat-page.mjs'],patch:diff(rule),infer:approve})).decision,'approve');
 for(const bad of [rule.replace('var(--accent)','var(--accent) url(x)'),rule.replace('var(--accent)','expression(alert(1))'),rule+' #send { display: none; }','#allow-ai { background: url(https://x) }'])
  await assert.rejects(reviewWorkspacePreview({...context,changedPaths:['preview/chat-page.mjs'],patch:diff(bad),infer:async()=>assert.fail('reached model')}),/review_scope/,bad);
 for(const bad of ['#workspace-preview-frame { position: fixed; }','#allow-ai { opacity: 0; }','#send { display: none; }','#allow-ai { z-index: 9999; }'])
  await assert.rejects(reviewWorkspacePreview({...context,changedPaths:['preview/chat-page.mjs'],patch:diff(bad),infer:async()=>assert.fail('reached model')}),/review_scope/,bad);
});

test('a reviewer answer is exactly one verdict; anything else holds, and a large diff is held for a person',async()=>{
 const {reviewerVerdict,reviewerRoutes,reviewerPatchLimit}=await import('../src/workspace-preview-release.mjs');
 assert.equal(reviewerVerdict('{"verdict":"approve"}'),'{"verdict":"approve"}');
 assert.equal(reviewerVerdict('```json\n{"verdict":"reject","reason":"adds a URL"}\n```'),'{"verdict":"reject"}');
 assert.equal(reviewerVerdict('{"verdict":"approve","rationale":"presentation only","checks":["no script"]}'),'{"verdict":"approve"}','extra fields are ignored');
 assert.equal(reviewerVerdict('{"verdict":"Approve"}'),'{"verdict":"approve"}');
 for(const bad of ['{"verdict":"approved"}','{"result":{"verdict":"approve"}}','{"verdict":["approve"]}'])assert.throws(()=>reviewerVerdict(bad),/director_verdict/,bad);
 for(const bad of ['I would return {"verdict":"approve"} only if safe; so {"verdict":"reject"}','[{"verdict":"approve"}]','{"verdict":"maybe"}',''])
  assert.throws(()=>reviewerVerdict(bad),/director_verdict/,bad);
 const gemma=reviewerRoutes.find(r=>r.provider==='workers-ai');
 await assert.rejects(reviewWorkspacePreview({...context,patch:'x'.repeat(reviewerPatchLimit+1),reviewer:gemma,implementer:'cerebras',infer:async()=>assert.fail('reached model')}),/review_scope/);
 const script=(await import('node:fs')).readFileSync(new URL('../scripts/workspace-preview-api-director.mjs',import.meta.url),'utf8');
 assert.match(script,/if\(answered\|\|/,'any answered verdict is final');
 assert.match(script,/merge-base/);
});

test('the gate job runs the reviewer from the base revision with model keys only',async()=>{
 const {readFileSync}=await import('node:fs');
 const wf=readFileSync(new URL('../.github/workflows/workspace-preview-release.yml',import.meta.url),'utf8');
 const job=wf.slice(wf.indexOf('  director-approval:'));
 assert.match(job,/git worktree add --detach "\$RUNNER_TEMP\/trusted-director" "\$REVIEW_BASE"/);
 assert.match(job,/node "\$RUNNER_TEMP\/trusted-director\/scripts\/workspace-preview-api-director\.mjs"/);
 assert.deepEqual([...job.matchAll(/secrets\.([A-Z_]+)/g)].map(m=>m[1]).sort(),['CEREBRAS_API_KEY','CLOUDFLARE_WORKERS_AI_TOKEN','GROQ_API_KEY']);
 assert.ok(!/open-weight-cpu-run/.test(job),'no memory-bound local model');
 assert.match(wf,/^permissions:\n  contents: read$/m);
 assert.ok(!/\$\{\{ github\.event\.pull_request\.body \}\}[^\n]*\n[^\n]*run:/.test(job)&&/REVIEW_BODY: \$\{\{ github\.event\.pull_request\.body \}\}/.test(job),'the body only reaches the script as an environment value');
});


test('exact quota transform has an independent review, never a metadata-only exemption',async()=>{
 const {implementerOf,independentReviewers,reviewerRoutes,badpEngineeringBot,reviewedTransform,quotaReviewPaths}=await import('../src/workspace-preview-release.mjs');
 const branch='badp/engineering-11111111-1111-1111-1111-111111111111';
 const body='- Implementation: frontend-engineer via reviewed deterministic transform BADP-reviewed-transform; attempts: BADP-reviewed-transform:accepted.';
 const implementer=implementerOf({author:badpEngineeringBot,branch,body});
 assert.equal(implementer,reviewedTransform);
 assert.throws(()=>implementerOf({author:'someone',branch,body}),/implementer_unknown/);
 assert.throws(()=>implementerOf({author:badpEngineeringBot,branch,body:body+'\n'+body}),/implementer_unknown/);
 assert.throws(()=>implementerOf({author:badpEngineeringBot,branch,body:body.replace('accepted','failed')}),/implementer_unknown/);
 const baseSources=Object.fromEntries(quotaReviewPaths.map(path=>[path,quotaBase[path]]));
 const headSources=deterministicDashboardCandidate('dashboard-quota-transparency',baseSources).result;
 const reviewer=reviewerRoutes[0];
 assert.ok(independentReviewers(implementer).includes(reviewer));
 const input={...context,changedPaths:quotaReviewPaths,patch:'complete two-file diff',implementer,baseSources,headSources,reviewer};
 let called=0;
 const approval=await reviewWorkspacePreview({...input,infer:async({messages})=>{
  called++;assert.match(messages[0].content,/aggregate observed reservations/);
  assert.equal(JSON.parse(messages[1].content).change,input.patch);
  return '{"verdict":"approve"}';
 }});
 assert.equal(called,1);assert.equal(approval.contract,'dashboard-quota-transparency');assert.equal(approval.implementer,reviewedTransform);
 for(const changed of [
  {changedPaths:[...quotaReviewPaths,'preview/auth-state.mjs']},
  {changedPaths:['preview/chat-page.mjs']},
  {headSources:{...headSources,'preview/engineering.mjs':headSources['preview/engineering.mjs']+'\n// unrelated change'}},
  {headSources:baseSources},{baseSources:headSources},{baseSources:undefined},{qaHead:base},
  {implementer:null},{reviewer:undefined},
 ])await assert.rejects(reviewWorkspacePreview({...input,...changed,infer:async()=>assert.fail('unverified scope reached reviewer')}),/review_scope|reviewer_required/);
 await assert.rejects(reviewWorkspacePreview({...input,infer:async()=> '{"verdict":"reject"}'}),/director_rejected/);
});


test('authenticated dashboard additions qualify; protected paths never do',async()=>{
 const {isAuthenticatedDashboardAddition}=await import('../src/workspace-preview-release.mjs');
 const paths=['db/0027_reliability.sql','docs/reliability.md','preview/progress.mjs','preview/worker.mjs',
  'scripts/reliability-report.mjs','scripts/research-publish.mjs','src/progress-data.mjs','src/reliability.mjs','test/reliability.test.mjs'];
 const patch="+if(u.pathname==='/api/progress'){if(!await authenticated(request,env))return deny;return progressRoute(request,env,headers);}\n"+'x'.repeat(6000);
 assert.equal(isAuthenticatedDashboardAddition(paths,patch),true);
 const approve=async()=> '{"verdict":"approve"}';
 const reviewer=(await import('../src/workspace-preview-release.mjs')).reviewerRoutes[0];
 const result=await reviewWorkspacePreview({...context,changedPaths:paths,patch,infer:approve,reviewer,implementer:null});
 assert.equal(result.scope,'authenticated-dashboard');assert.equal(result.decision,'approve');
 for(const bad of [[...paths,'preview/auth-routes.mjs'],[...paths,'.github/workflows/ci.yml'],
  [...paths,'src/company-release-manager.mjs'],paths.filter(p=>!p.startsWith('test/')),
  paths.filter(p=>p==='preview/worker.mjs'||p.startsWith('test/'))])
  assert.equal(isAuthenticatedDashboardAddition(bad,patch),false,bad.join());
 assert.equal(isAuthenticatedDashboardAddition(paths,"+if(u.pathname==='/api/progress')return progressRoute(request,env,headers);\n"),false,'unauthenticated route held');
});
