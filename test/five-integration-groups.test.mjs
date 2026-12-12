import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {initializeEngineeringServices,engineeringServiceSchema} from '../src/engineering-service-schema.mjs';
import {d1SkillAudit} from '../src/d1-skill-audit.mjs';
import {createEngineeringServices} from '../src/engineering-service-runtime.mjs';
import {engineeringReadiness} from '../src/engineering-readiness.mjs';
import {budgetSchema} from '../src/d1-ai-budget.mjs';
function fixture(t){
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());
 sql.exec(budgetSchema);
 const db={prepare(query){const s=sql.prepare(query);const bound=(args)=>({run:async()=>({success:true,meta:{changes:Number(s.run(...args).changes)}}),all:async()=>({results:s.all(...args)})});return {...bound([]),bind:(...args)=>bound(args)};},batch:async statements=>{const result=[];for(const s of statements)result.push(await s.run());return result;}};
 return {db,sql};
}
test('schema initialization is explicit, repeatable and fails closed',async t=>{
 const {db,sql}=fixture(t);await initializeEngineeringServices(db);await initializeEngineeringServices(db);
 assert.equal(sql.prepare("SELECT count(*) AS n FROM sqlite_master WHERE type='table' AND name LIKE 'engineering_%'").get().n,engineeringServiceSchema.length);
 await assert.rejects(initializeEngineeringServices({prepare:()=>({}),batch:async()=>[]}),/schema_initialization_failed/);
});
test('audit writes only bounded scope fields and rejects invalid state',async t=>{
 const {db,sql}=fixture(t);await initializeEngineeringServices(db);const audit=d1SkillAudit(db);
 await audit.append({projectId:'p',taskId:'t',state:'admitted',engine:'opencode',secret:'never-record'});
 const row=sql.prepare('SELECT scope_json FROM engineering_skill_audit').get();
 assert.deepEqual(JSON.parse(row.scope_json),{engine:'opencode'});
 await assert.rejects(audit.append({projectId:'p',taskId:'t',state:'published'}),/invalid_audit_event/);
});
test('composed service stores authorized knowledge and refuses unverified runner',async t=>{
 const {db,sql}=fixture(t);await initializeEngineeringServices(db);
 const services=createEngineeringServices({db,projects:{get:async()=>({id:'p',repository:'bmkamel/bmk-badp',agentExecutionEnabled:true,allowedEngines:[]})},loadEvidence:async()=>({}),runner:{run:async()=>{throw Error('unexpected');}},configuredProviders:[{id:'groq',verifiedFree:true}]});
 const actor={memberships:[{projectId:'p',role:'owner'}]},baseSha='a'.repeat(40);
 await services.knowledge.record({actor,projectId:'p',entry:{id:'d',type:'decision',text:'Review required',baseSha}});
 assert.equal((await services.knowledge.list({actor,projectId:'p'})).length,1);
 assert.equal((await services.capacity()).state,'candidate');
 await assert.rejects(services.runtime.run({projectId:'p',taskId:'t',task:'patch',job:{repository:'bmkamel/bmk-badp',baseSha}}),/no_qualified_skill_engine/);
 assert.equal(sql.prepare('SELECT count(*) AS n FROM engineering_repository_leases').get().n,0);
 assert.equal(sql.prepare('SELECT state FROM engineering_skill_audit').get().state,'blocked');
});
test('readiness never promotes inventory into verified production',()=>{
 const report=engineeringReadiness({baseSha:'a'.repeat(40)});
 assert.deepEqual(report.inventory,{engines:6,definedSkills:48,definedRoles:16});
 assert.equal(report.verifiedFixtureEdits,0);assert.equal(report.productionReady,false);
});
