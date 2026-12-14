import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {roleActivation} from '../src/role-activation.mjs';
import {companyRoster} from '../src/company-roster.mjs';
import {officeRoster,officeTeams} from '../preview/office-roster.mjs';
import {officeState,qualifiedSet} from '../preview/office-state.mjs';
import {officeRoute} from '../preview/office.mjs';
import {officePage,officeScript} from '../preview/office-page.mjs';
import {createActivityRecorder,phaseOfRole} from '../src/agent-activity.mjs';
import {freeModelCaps} from '../src/free-model-budget.mjs';
import worker from '../preview/worker.mjs';

const now=2_000_000_000;
const caps=freeModelCaps();
const by=(state,id)=>state.colleagues.find(c=>c.id===id);

function sqliteD1(files){
 const sql=new DatabaseSync(':memory:');
 for(const f of files)sql.exec(readFileSync(new URL('../db/'+f,import.meta.url),'utf8'));
 const db={prepare(q){return {bind(...a){return {
  run:async()=>/RETURNING/u.test(q)?{results:sql.prepare(q).all(...a)}:{meta:{changes:Number(sql.prepare(q).run(...a).changes)}},
  all:async()=>({results:sql.prepare(q).all(...a)}),
  first:async()=>sql.prepare(q).get(...a)??null,
 };}};}};
 return {sql,db};
}

test('office roster mirrors all 41 activated roles',()=>{
 assert.equal(officeRoster.length,41);
 for(const role of roleActivation){
  const o=officeRoster.find(r=>r.id===role.id);
  assert.ok(o,role.id);
  assert.equal(o.wave,role.wave,role.id);
  assert.equal(o.execution,role.execution,role.id);
  assert.equal(o.team,role.team);
  assert.ok(o.titleAr&&o.charterAr);
 }
 assert.deepEqual(new Set(officeTeams.map(t=>t.id)),new Set(companyRoster.map(r=>r.team)));
});

test('wave 1 is qualified by default and the rest are in qualification',()=>{
 const s=officeState({caps,now});
 assert.equal(s.stats.qualified,12);
 assert.equal(by(s,'frontend-engineer').status,'idle');
 assert.equal(by(s,'backend-engineer').status,'training');
 assert.deepEqual([...qualifiedSet([{role_id:'tool-evaluator',qualified:1},{role_id:'nope',qualified:1}])],['tool-evaluator']);
});

test('statuses come only from recorded rows',()=>{
 const activity=[
  {id:4,role_id:'unit-test-specialist',run_id:'9',phase:'test',state:'running',task:'Focus ring',started_at:now-60},
  {id:3,role_id:'product-owner',run_id:'9',phase:'plan',state:'done',task:'Focus ring',started_at:now-120,ended_at:now-90},
  {id:2,role_id:'tool-evaluator',run_id:'8',phase:'qualify',state:'needs_owner',summary:'Passed qualification',started_at:now-4000,ended_at:now-4000},
  {id:1,role_id:'public-researcher',run_id:'7',phase:'research',state:'running',started_at:now-3*3600},
  {id:0,role_id:'ghost',run_id:'9',phase:'plan',state:'running',started_at:now},
 ];
 const s=officeState({activity,caps,now});
 assert.equal(by(s,'unit-test-specialist').status,'working');
 assert.equal(by(s,'tool-evaluator').status,'needs_you');
 assert.equal(by(s,'public-researcher').status,'idle','a stale running row is not shown as work');
 assert.equal(by(s,'frontend-engineer').status,'next');
 assert.equal(s.stats.working,1);
 assert.equal(s.stats.needsYou,1);
 assert.equal(s.feed.length,4,'unknown roles are dropped');
});

test('scope requests, pause, failures and exhausted free quota',()=>{
 assert.equal(by(officeState({needsScope:2,caps,now}),'product-owner').status,'needs_you');
 const paused=officeState({paused:true,caps,now});
 assert.ok(paused.colleagues.every(c=>c.status==='paused'));
 const failed=officeState({activity:[{id:1,role_id:'frontend-engineer',run_id:'1',phase:'implement',state:'failed',started_at:now-100,ended_at:now-90}],caps,now});
 assert.equal(by(failed,'frontend-engineer').status,'blocked');
 const budget=caps.map(c=>({provider:c.provider,model:c.model,requests:c.requests,tokens:0}));
 const out=officeState({budget,caps,now});
 assert.equal(out.stats.cloudExhausted,true);
 assert.equal(by(out,'product-owner').status,'break');
 assert.equal(by(out,'quality-lead').status,'idle','deterministic roles need no model quota');
});

test('recorder writes running then done rows with tokens, and never throws on storage errors',async()=>{
 const {sql,db}=sqliteD1(['0022_agent_activity.sql']);
 const usage=[];
 const rec=createActivityRecorder({db,runId:'42'});
 const infer=rec.wrapInfer(async ({agent})=>{
  assert.equal(sql.prepare("SELECT state FROM agent_activity WHERE role_id=?").get(agent.role).state,'running');
  usage.push({prompt:100,completion:20});
  return {content:JSON.stringify({title:'Focus ring',id:'focus-ring'}),route:'groq-120b'};
 },{usage});
 await infer({agent:{role:'product-owner'}});
 const row=sql.prepare('SELECT * FROM agent_activity').get();
 assert.equal(row.state,'done');assert.equal(row.phase,'plan');assert.equal(row.tokens,120);assert.equal(row.route,'groq-120b');assert.equal(row.run_id,'42');
 const failing=rec.wrapInfer(async()=>{throw Error('free_capacity_exhausted');});
 await assert.rejects(failing({agent:{role:'frontend-engineer'}}),/free_capacity_exhausted/);
 const f=sql.prepare("SELECT * FROM agent_activity WHERE role_id='frontend-engineer'").get();
 assert.equal(f.state,'failed');assert.equal(f.task,'Focus ring');
 await rec.syncQualified(['product-owner']);
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM agent_roles').get().n,41);
 await rec.recordQualification([{role:'tool-evaluator',passed:true},{role:'data-architect',passed:false,error:'advice_not_grounded_in_fixture'}],['product-owner']);
 assert.equal(sql.prepare("SELECT state FROM agent_activity WHERE role_id='tool-evaluator'").get().state,'needs_owner');
 const broken=createActivityRecorder({db:{prepare(){throw Error('d1_500');}}});
 assert.equal(await broken.wrapInfer(async()=>({content:'{}'}))({agent:{role:'product-owner'}}).then(r=>r.content),'{}');
 assert.equal(phaseOfRole('unit-test-specialist'),'test');
 assert.equal(phaseOfRole('quality-lead'),'verify');
});

test('office API reads D1 end to end and is read-only',async()=>{
 const {db}=sqliteD1(['0010_engineering_queue.sql','0011_engineering_controls.sql','0013_engineering_model_tasks.sql','0021_free_model_budget.sql','0022_agent_activity.sql']);
 const rec=createActivityRecorder({db,runId:'5'});
 await rec.syncQualified(roleActivation.filter(r=>r.wave<=2).map(r=>r.id));
 await rec.start({role:'company-director',phase:'review',task:'Focus ring'});
 const env={ENGINE_DB:db,GITHUB_ALLOWED_ID:'1'};
 const r=await officeRoute(new Request('https://x/api/office'),env,{});
 assert.equal(r.status,200);
 const body=await r.json();
 assert.equal(body.stats.qualified,22);
 assert.equal(by(body,'company-director').status,'working');
 assert.equal(body.quota.length,caps.length);
 assert.equal((await officeRoute(new Request('https://x/api/office',{method:'POST'}),env,{})).status,405);
 const empty=await officeRoute(new Request('https://x/api/office'),{ENGINE_DB:sqliteD1([]).db},{});
 assert.equal(empty.status,200,'missing tables read as empty');
 assert.equal((await empty.json()).stats.roles,41);
});

test('office page and API stay private, local and bilingual',async()=>{
 for(const p of ['/api/office','/dashboard/office','/dashboard/office.js']){
  const r=await worker.fetch(new Request('https://example.com'+p));
  assert.equal(r.status,401,p);
 }
 const ar=officePage('ar');
 assert.match(ar,/dir="rtl"/u);
 assert.match(ar,/مكتب BADP/u);
 assert.match(ar,/<script src="\/dashboard\/office\.js"><\/script>/u);
 assert.doesNotMatch(ar+officeScript,/https?:\/\/(?!www\.w3\.org\/2000\/svg)/u,'no external assets');
 assert.doesNotMatch(officeScript,/innerHTML/u,'text is set with textContent only');
 assert.match(officePage('en'),/dir="ltr"/u);
});
