import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {roleActivation} from '../src/role-activation.mjs';
import {companyRoster} from '../src/company-roster.mjs';
import {officeRoster,officeTeams} from '../preview/office-roster.mjs';
import {officeState} from '../preview/office-state.mjs';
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

test('office roster mirrors all 44 activated roles',()=>{
 assert.equal(officeRoster.length,44);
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
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM agent_roles').get().n,44);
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
 assert.equal(body.stats.roles,16);
 assert.equal(body.stats.qualified,body.colleagues.filter(c=>c.wave<=2).length);
 assert.equal(body.stats.qualified,12);
 assert.equal(by(body,'company-director').status,'running');
 assert.equal(body.quota.length,caps.length);
 assert.equal((await officeRoute(new Request('https://x/api/office',{method:'POST'}),env,{})).status,405);
 const empty=await officeRoute(new Request('https://x/api/office'),{ENGINE_DB:sqliteD1([]).db},{});
 assert.equal(empty.status,200,'missing tables read as empty');
 const e=await empty.json();
 assert.equal(e.stats.roles,16);
 assert.equal(e.colleagues.length,16);
 assert.equal(e.stats.qualificationVerified,false);
});

test('office page and API stay private, local and bilingual',async()=>{
 for(const p of ['/api/office','/dashboard/office','/dashboard/office.js']){
  const r=await worker.fetch(new Request('https://example.com'+p));
  assert.equal(r.status,401,p);
 }
 const ar=officePage('ar');
 assert.match(ar,/dir="rtl"/u);
 assert.match(ar,/غرفة تحكم BADP/u);
 assert.match(ar,/<script src="\/dashboard\/office\.js"><\/script>/u);
 const urls=(ar+officeScript).match(/https?:\/\/[^\s'"`)]+/gu)??[];
 assert.ok(urls.every(u=>u==='http://www.w3.org/2000/svg'),'no external URLs: '+urls.join(' '));
 assert.doesNotMatch(officeScript,/innerHTML/u,'text is set with textContent only');
 assert.match(officePage('en'),/dir="ltr"/u);
});
