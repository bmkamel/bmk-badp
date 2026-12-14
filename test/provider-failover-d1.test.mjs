import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {generateDashboardCandidate,editSendAnchor} from '../src/dashboard-task-engineering.mjs';
import {budgetSchema} from '../src/d1-ai-budget.mjs';
import {usageTableProviders} from '../src/model-queue-schedule.mjs';

const migration=name=>readFileSync(new URL('../db/'+name,import.meta.url),'utf8');
const upTo=last=>readdirSync(new URL('../db/',import.meta.url)).filter(n=>/^00(1[0-9]|2[0-9])_.+\.sql$/.test(n)&&n<=last).sort();
function database(last){
 const sql=new DatabaseSync(':memory:');
 sql.exec('PRAGMA foreign_keys=ON');
 for(const name of upTo(last))sql.exec(migration(name));
 return sql;
}
// A D1-shaped adapter over node:sqlite, so the production code path runs unchanged.
const d1=sql=>({prepare:q=>({bind:(...p)=>({run:async()=>({meta:sql.prepare(q).run(...p)})})})});
const page=readFileSync(new URL('../preview/chat-page.mjs',import.meta.url),'utf8');
const rule='@media (max-width: 560px) { #workspace-edit-send { width: 100%; min-height: 48px; } }';
const proposal=JSON.stringify({patches:[{path:'preview/chat-page.mjs',find:editSendAnchor,replace:editSendAnchor+'\n'+rule}]});

test('db/0023 keeps every existing usage row and id, keeps foreign keys valid, and accepts the routed providers',()=>{
 const sql=database('0022_agent_activity.sql');
 sql.prepare("INSERT INTO engineering_model_tasks(id,owner,kind,research) VALUES ('t1','owner','dashboard-mobile-edit-send','{}')").run();
 const legacy=[['groq','accepted'],['openrouter-free','daily_quota'],['groq','invalid_proposal'],['openrouter-free','provider_or_validation_failure']];
 for(const [provider,outcome] of legacy)sql.prepare("INSERT INTO engineering_usage(task_id,run_id,provider,outcome,prompt_tokens,completion_tokens) VALUES ('t1','r1',?,?,10,5)").run(provider,outcome);
 assert.throws(()=>sql.prepare("INSERT INTO engineering_usage(task_id,run_id,provider,outcome) VALUES ('t1','r2','cerebras','accepted')").run(),/CHECK/,'the bug: cerebras rejected before 0023');
 const before=sql.prepare('SELECT id,task_id,run_id,provider,outcome,prompt_tokens,completion_tokens,recorded_at FROM engineering_usage ORDER BY id').all().map(r=>({...r}));
 sql.exec(migration('0023_provider_usage_and_direct_assignments.sql'));
 const after=sql.prepare('SELECT id,task_id,run_id,provider,outcome,prompt_tokens,completion_tokens,recorded_at FROM engineering_usage ORDER BY id').all().map(r=>({...r}));
 assert.deepEqual(after,before,'historical usage preserved row for row');
 assert.deepEqual(sql.prepare('PRAGMA foreign_key_check').all(),[]);
 for(const p of usageTableProviders)sql.prepare("INSERT INTO engineering_usage(task_id,run_id,provider,outcome) VALUES ('t1','r2',?,'rate_limited')").run(p);
 assert.throws(()=>sql.prepare("INSERT INTO engineering_usage(task_id,run_id,provider,outcome) VALUES ('missing','r2','groq','accepted')").run(),/FOREIGN KEY/);
 assert.throws(()=>sql.prepare("INSERT INTO engineering_usage(run_id,provider,outcome) VALUES ('r2','groq','accepted')").run(),/CHECK/,'every row belongs to a task or an assignment');
 assert.throws(()=>sql.prepare("INSERT INTO engineering_usage(task_id,run_id,provider,outcome) VALUES ('t1','r2','paid-provider','accepted')").run(),/CHECK/);
 assert.ok(sql.prepare("SELECT name FROM sqlite_master WHERE name='engineering_usage_providers_v2'").get(),'the deploy step detects the applied migration by this index');
 sql.close();
});

test('isolated D1: the first provider is exhausted, Workers AI returns a valid candidate in the same run, both attempts are recorded once',async()=>{
 const sql=database('0023_provider_usage_and_direct_assignments.sql');
 sql.exec(budgetSchema);
 sql.prepare("INSERT INTO director_assignments(id,kind,base_sha,branch,roles,research,stage_owner,run_id) VALUES ('a1','dashboard-mobile-edit-send',?,'badp/direct-a1','{}','{}','frontend-engineer','run-1')").run('b'.repeat(40));
 // Cerebras already spent its 8 queue requests today.
 sql.exec("INSERT INTO ai_daily_budget(provider,day,requests,units) VALUES ('cerebras',CAST(unixepoch()/86400 AS INTEGER),8,1000)");
 const calls=[];
 const fetcher=async(url,init)=>{
  calls.push(new URL(url).host);
  assert.ok(!init.body.includes('fixture-workers-ai-token'),'token never in the body');
  return Response.json({choices:[{finish_reason:'stop',message:{content:proposal}}],usage:{prompt_tokens:900,completion_tokens:60}});
 };
 const record=async(provider,outcome,usage)=>{sql.prepare('INSERT INTO engineering_usage(assignment_id,run_id,provider,outcome,prompt_tokens,completion_tokens) VALUES (?,?,?,?,?,?)').run('a1','run-1',provider,outcome,usage?.prompt_tokens??null,usage?.completion_tokens??null);};
 const result=await generateDashboardCandidate({kind:'dashboard-mobile-edit-send',sources:{'preview/chat-page.mjs':page},opportunity:{},db:d1(sql),
  cerebrasApiKey:'fixture-cerebras-key',workersAiToken:'fixture-workers-ai-token',record,fetcher});
 assert.equal(result.provider,'workers-ai','same-run failover, no requeue');
 assert.ok(result.result['preview/chat-page.mjs'].includes(rule),'a valid, materialized candidate');
 assert.deepEqual(result.attempts,[{provider:'cerebras',outcome:'daily_quota',code:'daily_quota'},{provider:'workers-ai',outcome:'accepted'}]);
 assert.deepEqual(calls,['api.cloudflare.com'],'the exhausted provider was never called');
 assert.deepEqual(sql.prepare('SELECT provider,outcome,prompt_tokens,completion_tokens FROM engineering_usage WHERE assignment_id=? ORDER BY id').all('a1').map(r=>({...r})),
  [{provider:'cerebras',outcome:'daily_quota',prompt_tokens:null,completion_tokens:null},{provider:'workers-ai',outcome:'accepted',prompt_tokens:900,completion_tokens:60}]);
 assert.deepEqual(sql.prepare('SELECT provider,requests FROM ai_daily_budget ORDER BY provider').all().map(r=>[r.provider,r.requests]),[['cerebras',8],['workers-ai',1]],'no double counting');
 sql.close();
});

test('when every approved route fails, the result names each route as the blocker',async()=>{
 const sql=database('0023_provider_usage_and_direct_assignments.sql');
 sql.exec(budgetSchema);
 const fetcher=async url=>new Response('{"errors":[{"code":3040}]}',{status:429});
 const result=await generateDashboardCandidate({kind:'dashboard-mobile-edit-send',sources:{'preview/chat-page.mjs':page},opportunity:{},db:d1(sql),
  cerebrasApiKey:'fixture-c',workersAiToken:'fixture-w',record:async()=>{},fetcher});
 assert.equal(result.reason,'cerebras_rate_limit');
 assert.equal(result.blocker,'cerebras=cerebras_rate_limit,workers-ai=workers_ai_rate_limit');
 sql.close();
});
