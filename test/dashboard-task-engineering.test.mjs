import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {mobileSendAnchor,compactDashboardContext,dashboardTaskContract,eligibleDashboardTasks,deterministicDashboardCandidate,generateDashboardCandidate,materializeDashboardCandidate,verifyDashboardCandidate} from '../src/dashboard-task-engineering.mjs';
import {directorEvidenceKind,directorEvidencePath,directorEvidenceAnchor,directorEvidencePresent} from '../src/director-evidence-contract.mjs';
import {budgetSchema} from '../src/d1-ai-budget.mjs';
import {quotaBase} from './fixtures/quota-transparency-base.mjs';

const base='a'.repeat(40);
// The attempt trail and blocker are checked in their own tests.
const core=({attempts,blocker,...rest})=>rest;
const sources={
 'preview/engineering.mjs':`return reply({tasks:results,intake:intake.results,usage:usage.results,paused:control?.paused!==0,inspection,discovery});`,
 'preview/chat-page.mjs':`const {tasks,intake=[],usage=[],paused,inspection,discovery}=await engineering();`,
};

const preRepairSources={
 'preview/engineering.mjs':[
 '        SELECT id,kind,recipe,status,run_id,pr,merge_sha,evidence,requested_at,NULL AS reason,NULL AS research,NULL AS provider FROM engineering_queue WHERE owner=?',
 '        UNION ALL SELECT id,kind,NULL,status,run_id,pr,merge_sha,evidence,requested_at,reason,research,provider FROM engineering_model_tasks WHERE owner=?',
 '      '+sources['preview/engineering.mjs']
 ].join('\n'),
 'preview/chat-page.mjs':[
 ...Array(20).fill('// unrelated fixture'),
 '    '+sources['preview/chat-page.mjs'],
 "    const status=$('engineering-inspection');",
 "    status.textContent=inspection ? t('Latest inspection: ','آخر فحص: ')+new Date(inspection.day*86400000).toISOString().slice(0,10) : '';",
 ...Array(20).fill('// unrelated fixture'),
 "       if(task.reason) line.append(node('small',task.reason));",
 ...Array(20).fill('// unrelated fixture')
 ].join('\n')
};

const opportunity=(requirement,files)=>{const evidence=files.map(path=>({path,sha256:'c'.repeat(64)}));return {id:createHash('sha256').update(JSON.stringify([base,requirement,evidence.map(item=>[item.path,item.sha256])])).digest('hex'),requirement,title:requirement,base,status:'review-required',executionAuthorized:false,verifierAvailable:true,excludedReason:null,evidence,allowedFiles:[...files]};};

test('only registered review-only findings can become bounded dynamic candidates',()=>{
 const findings=[opportunity('data-freshness',['preview/engineering.mjs','preview/chat-page.mjs']),opportunity('retry-visibility',['preview/engineering.mjs','preview/chat-page.mjs'])];
 assert.deepEqual(eligibleDashboardTasks(findings).map(item=>item.kind),['dashboard-data-freshness','dashboard-retry-visibility']);
 assert.deepEqual(eligibleDashboardTasks(findings.map(item=>({...item,executionAuthorized:true}))),[]);
 assert.deepEqual(eligibleDashboardTasks(findings.map(item=>({...item,verifierAvailable:false}))),[]);
 assert.deepEqual(eligibleDashboardTasks([opportunity('unknown',findings[0].allowedFiles)]),[]);
});

test('freshness candidate applies exact bounded patches and passes the immutable verifier',()=>{
 const kind='dashboard-data-freshness';
 const proposal=JSON.stringify({patches:[
  {path:'preview/engineering.mjs',find:sources['preview/engineering.mjs'],replace:`return reply({generatedAt:new Date().toISOString(),tasks:results,intake:intake.results,usage:usage.results,paused:control?.paused!==0,inspection,discovery});`},
  {path:'preview/chat-page.mjs',find:sources['preview/chat-page.mjs'],replace:`const {tasks,intake=[],usage=[],paused,inspection,discovery,generatedAt}=await engineering();
    const refreshed=new Date(generatedAt); if(!Number.isNaN(refreshed.getTime())) status.textContent=t('Last updated: ','آخر تحديث: ')+refreshed.toLocaleString();`},
 ]});
 const candidate=materializeDashboardCandidate(kind,sources,proposal);
 assert.equal(verifyDashboardCandidate(kind,candidate),true);
 assert.ok(candidate['preview/chat-page.mjs'].includes('آخر تحديث'));
});

test('retry candidate must expose persisted attempts in the API and bilingual UI',()=>{
 const kind='dashboard-retry-visibility';
 const broken={...sources,
  'preview/engineering.mjs':`SELECT id,kind,recipe,status,run_id,pr,merge_sha,evidence,requested_at FROM engineering_queue; requested_at,reason,research,provider FROM engineering_model_tasks;`,
  'preview/chat-page.mjs':`if(task.reason) line.append(node('small',task.reason));`,
 };
 const candidate={
  'preview/engineering.mjs':`SELECT id,kind,recipe,status,run_id,pr,merge_sha,evidence,requested_at,attempts,NULL AS reason,NULL AS research,NULL AS provider FROM engineering_queue; requested_at,attempts,reason,research,provider FROM engineering_model_tasks;`,
  'preview/chat-page.mjs':`line.append(node('small',t('Attempts','المحاولات')+' '+task.attempts)); if(task.reason) line.append(node('small',task.reason));`,
 };
 assert.equal(verifyDashboardCandidate(kind,candidate),true);
 assert.equal(dashboardTaskContract(kind).files.length,2);
 assert.equal(verifyDashboardCandidate(kind,broken),false);
});

test('rejects duplicate anchors, protected paths and candidates that fail acceptance',()=>{
 const valid={patches:[
  {path:'preview/engineering.mjs',find:sources['preview/engineering.mjs'],replace:`return reply({generatedAt:new Date().toISOString(),tasks:results,intake:intake.results,usage:usage.results,paused:control?.paused!==0,inspection,discovery});`},
  {path:'preview/chat-page.mjs',find:sources['preview/chat-page.mjs'],replace:`const {tasks,intake=[],usage=[],paused,inspection,discovery,generatedAt}=await engineering();
    const refreshed=new Date(generatedAt); if(!Number.isNaN(refreshed.getTime())) status.textContent=t('Last updated: ','آخر تحديث: ')+refreshed.toLocaleString();`},
 ]};
 const duplicate=structuredClone(valid);duplicate.patches[0].find='absent';
 assert.throws(()=>materializeDashboardCandidate('dashboard-data-freshness',sources,JSON.stringify(duplicate)),/anchor_mismatch/);
 const untrusted=structuredClone(valid);untrusted.patches[0].path='src/repository-policy.mjs';
 assert.throws(()=>materializeDashboardCandidate('dashboard-data-freshness',sources,JSON.stringify(untrusted)),/invalid_dashboard_patch/);
 const unsafe=structuredClone(valid);unsafe.patches[0].replace+=';fetch("https://attacker.invalid")';
 assert.throws(()=>materializeDashboardCandidate('dashboard-data-freshness',sources,JSON.stringify(unsafe)),/unsafe_dashboard_patch/);
});

test('generation uses only the zero-cost provider, records usage and accepts the task verifier',async()=>{
 const sql=new DatabaseSync(':memory:');
 try{
  sql.exec(budgetSchema);
  const db={prepare:query=>({bind:(...params)=>({run:()=>({meta:sql.prepare(query).run(...params)})})})};
  const proposal=JSON.stringify({patches:[
   {path:'preview/engineering.mjs',find:sources['preview/engineering.mjs'],replace:`return reply({generatedAt:new Date().toISOString(),tasks:results,intake:intake.results,usage:usage.results,paused:control?.paused!==0,inspection,discovery});`},
   {path:'preview/chat-page.mjs',find:sources['preview/chat-page.mjs'],replace:`const {tasks,intake=[],usage=[],paused,inspection,discovery,generatedAt}=await engineering();
    const refreshed=new Date(generatedAt); if(!Number.isNaN(refreshed.getTime())) status.textContent=t('Last updated: ','آخر تحديث: ')+refreshed.toLocaleString();`},
  ]});
  const events=[];let sent;
  const fetcher=async(_url,init)=>{sent=JSON.parse(init.body);return Response.json({usage:{cost:0,prompt_tokens:100,completion_tokens:80},choices:[{finish_reason:'stop',message:{content:proposal}}]});};
  const result=await generateDashboardCandidate({kind:'dashboard-data-freshness',sources,opportunity:opportunity('data-freshness',['preview/engineering.mjs','preview/chat-page.mjs']),db,apiKey:'test-free-key',record:(...args)=>events.push(args),fetcher});
  assert.equal(result.provider,'openrouter-free');
  assert.equal(verifyDashboardCandidate('dashboard-data-freshness',result.result),true);
  assert.equal(sent.provider.max_price.request,0);
  assert.equal(sent.response_format.json_schema.name,'badp_dashboard_patch');
  assert.match(sent.messages[0].content,/plain JavaScript with existing variables/);
  assert.match(sent.messages[0].content,/Do not include comments, HTML, URLs/);
  assert.deepEqual(events.map(event=>event[1]),['accepted']);
 }finally{sql.close();}
});

test('quota denial stops before provider transport and does not claim a proposal',async()=>{
 let fetched=false;const events=[];
 const result=await generateDashboardCandidate({kind:'dashboard-data-freshness',sources,opportunity:{},db:{prepare(){throw Error('offline');}},apiKey:'test-free-key',record:(...args)=>events.push(args),fetcher:async()=>{fetched=true;throw Error('should_not_run');}});
 assert.equal(result.reason,'daily_quota');
 assert.equal(fetched,false);
 assert.deepEqual(events.map(event=>event[1]),['daily_quota']);
});

test('provider quota is not reported as the final reason when Groq returns an invalid proposal',async()=>{
 const reservations=[];const outcomes=[];let calls=0;
 const db={prepare:()=>({bind:provider=>({run:async()=>{reservations.push(provider);return {meta:{changes:provider==='groq'?1:0}};}})})};
 const result=await generateDashboardCandidate({kind:'dashboard-data-freshness',sources,opportunity:{},db,apiKey:'free',groqApiKey:'free-groq',groqFreeVerified:true,record:async(_provider,outcome)=>outcomes.push(outcome),fetcher:async url=>{
  calls++;assert.match(url,/api\.groq\.com/);
  return Response.json({choices:[{finish_reason:'stop',message:{content:'{"patches":[]}'}}],usage:{}});
 }});
 assert.deepEqual(reservations,['openrouter-free','groq','groq']);
 assert.equal(calls,2);
 assert.deepEqual(outcomes,['daily_quota','invalid_proposal','invalid_proposal']);
 assert.deepEqual(core(result),{reason:'daily_quota',diagnostic:'invalid_dashboard_patches'});
});

test('quota deferral preserves the last bounded provider failure reason',async()=>{
 let groqReservations=0;const outcomes=[];let calls=0;
 const db={prepare:()=>({bind:provider=>({run:async()=>({meta:{changes:provider==='groq'&&++groqReservations===1?1:0}})})})};
 const result=await generateDashboardCandidate({kind:'dashboard-data-freshness',sources,opportunity:{},db,apiKey:'free',groqApiKey:'free-groq',groqFreeVerified:true,record:async(_provider,outcome)=>outcomes.push(outcome),fetcher:async()=>{
  calls++;return Response.json({choices:[{finish_reason:'stop',message:{content:'{"patches":[]}'}}],usage:{}});
 }});
 assert.equal(calls,1);
 assert.deepEqual(outcomes,['daily_quota','invalid_proposal','daily_quota']);
 assert.deepEqual(core(result),{reason:'daily_quota',diagnostic:'invalid_dashboard_patches'});
});

test('generation exposes only allowlisted provider error codes for diagnosis',async()=>{
 const sql=new DatabaseSync(':memory:');
 try{
  sql.exec(budgetSchema);
  const db={prepare:query=>({bind:(...params)=>({run:()=>({meta:sql.prepare(query).run(...params)})})})};
  for(const [message,expected] of [['cloud_unavailable','cloud_unavailable'],['cloud_rate_limited','cloud_rate_limited'],['invalid_dashboard_proposal','invalid_dashboard_proposal'],['unsafe_dashboard_patch','unsafe_dashboard_patch'],['private provider detail with secret value','provider_or_validation_failure']]){
   let calls=0;const outcomes=[];
   const result=await generateDashboardCandidate({kind:'dashboard-data-freshness',sources,opportunity:{},db,apiKey:'test-free-key',record:async(_provider,outcome)=>{
    sql.exec("CREATE TABLE IF NOT EXISTS engineering_usage (provider TEXT NOT NULL CHECK(provider IN ('groq','openrouter-free')), outcome TEXT NOT NULL CHECK(outcome IN ('accepted','daily_quota','rate_limited','provider_or_validation_failure','invalid_proposal')))" );
    sql.prepare('INSERT INTO engineering_usage(provider,outcome) VALUES (?,?)').run(_provider,outcome);outcomes.push(outcome);
   },fetcher:async()=>{calls++;throw Error(message);}});
   assert.equal(result.reason,expected);
   assert.equal(calls,message.startsWith('cloud_')?1:2);
   assert.equal(outcomes.length,calls);
   assert.deepEqual(outcomes,Array(calls).fill(message==='invalid_dashboard_proposal'?'invalid_proposal':message==='cloud_rate_limited'?'rate_limited':'provider_or_validation_failure'));
  }
 }finally{sql.close();}
});

test('switches to verified free Groq when OpenRouter is unavailable, preserving provider-specific quota',async()=>{
 const sql=new DatabaseSync(':memory:');
 try{
  sql.exec(budgetSchema);
  const db={prepare:query=>({bind:(...params)=>({run:()=>({meta:sql.prepare(query).run(...params)})})})};
  const proposal=JSON.stringify({patches:[
   {path:'preview/engineering.mjs',find:sources['preview/engineering.mjs'],replace:'return reply({generatedAt:new Date().toISOString(),tasks:results,intake:intake.results,usage:usage.results,paused:control?.paused!==0,inspection,discovery});'},
   {path:'preview/chat-page.mjs',find:sources['preview/chat-page.mjs'],replace:"const {tasks,intake=[],usage=[],paused,inspection,discovery,generatedAt}=await engineering(); const refreshed=new Date(generatedAt); status.textContent=t('Last updated: ','آخر تحديث: ')+refreshed.toLocaleString();"},
  ]});
  const calls=[],events=[];
  const args={kind:'dashboard-data-freshness',sources,opportunity:{},db,apiKey:'test-openrouter',groqApiKey:'test-groq',groqFreeVerified:true,record:(...args)=>events.push(args),fetcher:async(url,init)=>{
   calls.push([url,init.headers.authorization]);if(url.includes('openrouter.ai'))return new Response('',{status:503});
   return Response.json({choices:[{finish_reason:'stop',message:{content:proposal}}],usage:{prompt_tokens:100,completion_tokens:100}});
  }};
  const result=await generateDashboardCandidate(args);
  assert.equal(result.provider,'groq');assert.equal(calls.length,2);
  assert.equal(calls[0][1],'Bearer test-openrouter');assert.equal(calls[1][1],'Bearer test-groq');
  assert.deepEqual(events.map(e=>e.slice(0,2)),[['openrouter-free','provider_or_validation_failure'],['groq','accepted']]);
  assert.deepEqual(sql.prepare('SELECT provider,requests FROM ai_daily_budget ORDER BY provider').all().map(x=>[x.provider,x.requests]),[['groq',1],['openrouter-free',1]]);
  calls.length=0;await generateDashboardCandidate({...args,groqFreeVerified:false});assert.equal(calls.length,1);
 }finally{sql.close();}
});
test('Groq fallback respects its context boundary without sending oversized source',async()=>{
 const sql=new DatabaseSync(':memory:');
 try{
  sql.exec(budgetSchema);const db={prepare:q=>({bind:(...p)=>({run:()=>({meta:sql.prepare(q).run(...p)})})})};
  const events=[];
  const result=await generateDashboardCandidate({kind:'dashboard-data-freshness',sources:{...sources,'preview/chat-page.mjs':'x'.repeat(17000)},opportunity:{},db,groqApiKey:'test',groqFreeVerified:true,record:(...a)=>events.push(a),fetcher:async()=>assert.fail('oversized prompt sent')});
  assert.equal(result.reason,'groq_context_limit');assert.equal(events[0][1],'provider_or_validation_failure','the audit outcome stays inside the usage table CHECK');assert.equal(result.blocker,'groq=groq_context_limit');
 }finally{sql.close();}
});

test('context compaction falls back to unique trusted anchors when source lines exceed provider limits',()=>{
 const api='return reply({tasks:results,intake:intake.results,usage:usage.results,paused:control?.paused!==0,inspection,discovery});';
 const ui='const {tasks,intake=[],usage=[],paused,inspection,discovery}=await engineering();';
 const status="const status=$('engineering-inspection');";
 const huge='x'.repeat(7000);
 const files={
  'preview/engineering.mjs':huge+api+huge,
  'preview/chat-page.mjs':huge+ui+huge+'\n'+huge+status+huge
 };
 const compact=compactDashboardContext('dashboard-data-freshness',files);
 assert.deepEqual(compact,{
  'preview/engineering.mjs':api,
  'preview/chat-page.mjs':ui+'\n'+status
 });
 for(const excerpt of Object.values(compact))assert.ok(Buffer.byteLength(excerpt)<=6000);
});

test('pre-repair dashboard fixture fits Groq using trusted exact excerpts',async()=>{
 const kind='dashboard-data-freshness';
 const files=preRepairSources;
 const compact=compactDashboardContext(kind,files);assert.ok(compact);
 for(const path of Object.keys(files)){assert.ok(files[path].includes(compact[path]));assert.ok(Buffer.byteLength(compact[path])<=6000);}
 assert.ok(compactDashboardContext('dashboard-retry-visibility',files));
 const sql=new DatabaseSync(':memory:');
 try{
  sql.exec(budgetSchema);const db={prepare:q=>({bind:(...p)=>({run:()=>({meta:sql.prepare(q).run(...p)})})})};
  const apiAnchor='return reply({tasks:results,intake:intake.results,usage:usage.results,paused:control?.paused!==0,inspection,discovery});';
  const uiStart='const {tasks,intake=[],usage=[],paused,inspection,discovery}=await engineering();';
  const uiEnd="status.textContent=inspection ? t('Latest inspection: ','آخر فحص: ')+new Date(inspection.day*86400000).toISOString().slice(0,10) : '';";
  const ui=files['preview/chat-page.mjs'];const uiAnchor=uiStart;
  assert.ok(ui.includes(uiAnchor));
  const proposal=JSON.stringify({patches:[
   {path:'preview/engineering.mjs',find:apiAnchor,replace:apiAnchor.replace('tasks:results','generatedAt:new Date().toISOString(),tasks:results')},
   {path:'preview/chat-page.mjs',find:uiAnchor,replace:uiAnchor.replace('inspection,discovery}','inspection,discovery,generatedAt}')+"\n    $('engineering-switch').title=t('Last updated: ','آخر تحديث: ')+new Date(generatedAt).toLocaleString();"}
  ]});
  const calls=[];
  const result=await generateDashboardCandidate({kind,sources:files,opportunity:{},db,groqApiKey:'fixture',groqFreeVerified:true,record:()=>{},fetcher:async(url,init)=>{
   calls.push(url);const body=JSON.parse(init.body);assert.ok(Buffer.byteLength(JSON.stringify(body.messages))<=16000);
   const payload=JSON.parse(body.messages[1].content);assert.equal(payload.files['preview/chat-page.mjs'],compact['preview/chat-page.mjs']);
   return Response.json({choices:[{finish_reason:'stop',message:{content:proposal}}],usage:{}});
  }});
  assert.equal(result.provider,'groq');assert.equal(calls.length,1);assert.ok(result.result['preview/chat-page.mjs'].length>compact['preview/chat-page.mjs'].length);
 }finally{sql.close();}
});
test('missing or ambiguous excerpt anchors fail closed',()=>{
 const files=preRepairSources;
 assert.equal(compactDashboardContext('dashboard-data-freshness',{...files,'preview/chat-page.mjs':'missing'}),null);
 assert.equal(compactDashboardContext('dashboard-data-freshness',{...files,'preview/chat-page.mjs':files['preview/chat-page.mjs']+'\n'+files['preview/chat-page.mjs']}),null);
});

test('pre-repair task anchors support safe visible freshness and retry patches',()=>{
 const files=preRepairSources;
 const api=files['preview/engineering.mjs'];
 const ui=files['preview/chat-page.mjs'];
 const apiAnchor=api.split('\n').find(line=>line.includes('return reply({tasks:results'));
 const start=ui.indexOf('    const {tasks,intake=[],usage=[],paused,inspection,discovery}=await engineering();');
 const anchor=ui.slice(start).split('\n').slice(0,3).join('\n');
 assert.match(anchor,/const status=\$/);
 assert.match(anchor,/status\.textContent=/);
 const replace=anchor.split('\n').map((line,index)=>index===0?line.replace('inspection,discovery}', 'inspection,discovery,generatedAt}'):index===2?line.replace('status.textContent=inspection','status.textContent=(inspection').replace(/;$/, ")+(generatedAt?' · '+t('Last updated: ','آخر تحديث: ')+new Date(generatedAt).toLocaleString():'');"):line).join('\n');
 const fresh=materializeDashboardCandidate('dashboard-data-freshness',files,JSON.stringify({patches:[
 {path:'preview/engineering.mjs',find:apiAnchor,replace:apiAnchor.replace('tasks:results','generatedAt:new Date().toISOString(),tasks:results')},
 {path:'preview/chat-page.mjs',find:anchor,replace}
 ]}));
 assert.match(fresh['preview/chat-page.mjs'],/status\.textContent=.*Last updated/);
 const sqlLines=api.split('\n').filter(line=>line.includes('SELECT id,kind,recipe,status')||line.includes('UNION ALL SELECT id,kind,NULL,status'));
 assert.equal(sqlLines.length,2);
 const sqlAnchor=sqlLines.join('\n');
 const reasonLine=ui.split('\n').find(line=>line.includes('if(task.reason) line.append'));
 const retry=materializeDashboardCandidate('dashboard-retry-visibility',files,JSON.stringify({patches:[
 {path:'preview/engineering.mjs',find:sqlAnchor,replace:sqlAnchor.replaceAll('requested_at,','requested_at,attempts,')},
 {path:'preview/chat-page.mjs',find:reasonLine,replace:"       if(Number.isInteger(task.attempts)) line.append(node('small',t('Attempts','المحاولات')+' '+task.attempts));\n"+reasonLine}
 ]}));
 assert.ok(verifyDashboardCandidate('dashboard-retry-visibility',retry));
});

test('retry sends safe validation feedback rather than repeating an identical prompt',async()=>{
 const sql=new DatabaseSync(':memory:');
 try{
  sql.exec(budgetSchema);
  const db={prepare:q=>({bind:(...p)=>({run:()=>({meta:sql.prepare(q).run(...p)})})})};
  const payloads=[];
  const result=await generateDashboardCandidate({kind:'dashboard-data-freshness',sources,opportunity:{},db,groqApiKey:'fixture',groqFreeVerified:true,record:()=>{},fetcher:async(_url,init)=>{
   payloads.push(JSON.parse(JSON.parse(init.body).messages[1].content));
   return Response.json({choices:[{finish_reason:'stop',message:{content:'{"patches":[]}'}}],usage:{}});
  }});
  assert.equal(result.reason,'invalid_dashboard_patches');
  assert.equal(payloads.length,2);
  assert.equal(payloads[0].previousFailure,undefined);
  assert.equal(payloads[1].previousFailure,'invalid_dashboard_patches');
 }finally{sql.close();}
});

test('reviewed transforms finish both known gaps without a model and refuse repetition or drift',()=>{
 const first=deterministicDashboardCandidate('dashboard-data-freshness',preRepairSources);
 assert.equal(first.provider,'BADP-reviewed-transform');
 assert.ok(verifyDashboardCandidate('dashboard-data-freshness',first.result));
 assert.equal(deterministicDashboardCandidate('dashboard-data-freshness',first.result),null);
 const second=deterministicDashboardCandidate('dashboard-retry-visibility',first.result);
 assert.equal(second.provider,'BADP-reviewed-transform');
 assert.ok(verifyDashboardCandidate('dashboard-retry-visibility',second.result));
 assert.ok(verifyDashboardCandidate('dashboard-data-freshness',second.result));
 assert.equal(deterministicDashboardCandidate('dashboard-retry-visibility',second.result),null);
 assert.equal(deterministicDashboardCandidate('dashboard-data-freshness',{...preRepairSources,'preview/chat-page.mjs':'changed source'}),null);
});
test('the registered director evidence column uses its exact reviewed transform without model or quota access',async()=>{
 const source=directorEvidenceAnchor+'\n    FROM director_assignments';
 const sources={[directorEvidencePath]:source};
 assert.equal(directorEvidencePresent(source),false);
 let modelCalls=0;
 const result=await generateDashboardCandidate({kind:directorEvidenceKind,sources,opportunity:{},record:()=>assert.fail('deterministic transform must not record provider usage'),fetcher:async()=>{modelCalls++;throw Error('model must not be called');}});
 assert.equal(result.provider,'BADP-reviewed-transform');
 assert.equal(result.attempts[0].outcome,'accepted');
 assert.equal(modelCalls,0);
 assert.ok(directorEvidencePresent(result.result[directorEvidencePath]));
 assert.equal(deterministicDashboardCandidate(directorEvidenceKind,result.result),null);
});
test('current dashboard gaps have either a reviewed transform or already satisfy acceptance',()=>{
 const files=Object.fromEntries(dashboardTaskContract('dashboard-data-freshness').files.map(path=>[path,readFileSync(new URL('../'+path,import.meta.url),'utf8')]));
 for(const kind of ['dashboard-data-freshness','dashboard-retry-visibility']){
  assert.ok(verifyDashboardCandidate(kind,files)||deterministicDashboardCandidate(kind,files));
 }
});

test('a full OpenRouter daily budget hands the same mobile task to free Groq without a router request', async t => {
 const sql=new DatabaseSync(':memory:');
 t.after(()=>sql.close());
 sql.exec(budgetSchema);
 sql.exec("INSERT INTO ai_daily_budget(provider,day,requests,units) VALUES ('openrouter-free',CAST(unixepoch()/86400 AS INTEGER),8,100)");
 const db={prepare:query=>({bind:(...params)=>({run:()=>({meta:sql.prepare(query).run(...params)})})})};
 const kind='dashboard-mobile-send-affordance';
 const src={'preview/chat-page.mjs':mobileSendAnchor+'\n'};
 const proposal=JSON.stringify({patches:[{path:'preview/chat-page.mjs',find:mobileSendAnchor,replace:mobileSendAnchor+'\n@media (max-width: 560px) { #send { width: 100%; min-height: 50px; } }'}]});
 const events=[],calls=[];
 const args={kind,sources:src,opportunity:{},db,apiKey:'example-or',groqApiKey:'example-groq',groqFreeVerified:true,record:(p,o)=>events.push([p,o]),
 fetcher:async url=>{
  calls.push(new URL(url).hostname);
  return Response.json({choices:[{finish_reason:'stop',message:{content:proposal}}],usage:{}});
 }};
 const result=await generateDashboardCandidate(args);
 assert.equal(result.provider,'groq');
 assert.equal(verifyDashboardCandidate(kind,result.result),true);
 assert.deepEqual(calls,['api.groq.com']);
 assert.deepEqual(events,[['openrouter-free','daily_quota'],['groq','accepted']]);
 sql.exec("UPDATE ai_daily_budget SET requests=8 WHERE provider='groq'");
 calls.length=0;
 assert.deepEqual(core(await generateDashboardCandidate(args)),{reason:'daily_quota'});
 assert.deepEqual(calls,[]);
});

test('upstream 429 with an exhausted alternate stays a temporary rate limit',async()=>{
 const calls=[];
 const db={prepare:()=>({bind:provider=>({run:async()=>({meta:{changes:provider==='openrouter-free'?1:0}})})})};
 const result=await generateDashboardCandidate({kind:'dashboard-data-freshness',sources,opportunity:{},db,apiKey:'example-or',groqApiKey:'example-groq',groqFreeVerified:true,record:()=>{},fetcher:async url=>{
  calls.push(new URL(url).hostname);
  return new Response('',{status:429});
 }});
 assert.deepEqual(calls,['openrouter.ai']);
 assert.deepEqual(core(result),{reason:'cloud_rate_limited'});
});


test('quota transparency dispatches an exact reviewed transform without model capacity and preserves visible status',async()=>{
 const kind='dashboard-quota-transparency';
 const files=Object.fromEntries(dashboardTaskContract(kind).files.map(path=>[path,quotaBase[path]]));
 assert.equal(verifyDashboardCandidate(kind,files),false);
 const result=await generateDashboardCandidate({kind,sources:files,record:()=>assert.fail('no model usage'),fetcher:async()=>assert.fail('no model request')});
 assert.equal(result.provider,'BADP-reviewed-transform');
 assert.ok(verifyDashboardCandidate(kind,result.result));
 const ui=result.result['preview/chat-page.mjs'];
 const at=ui.indexOf('if(dailyProviderUsage) status.append(');
 assert.ok(at>ui.indexOf('status.textContent=(inspection'));
 assert.ok(at<ui.indexOf("$('engineering-switch').textContent"));
 assert.equal(deterministicDashboardCandidate(kind,result.result),null);
 const drift={...files,'preview/chat-page.mjs':'different source'};
 assert.equal((await generateDashboardCandidate({kind,sources:drift,record:()=>assert.fail('no model usage')})).reason,'invalid_dashboard_context');
});
