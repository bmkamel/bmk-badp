import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {d1ProjectKnowledge,knowledgeSchema} from '../src/d1-project-knowledge.mjs';
import {d1EngineeringLease,engineeringLeaseSchema} from '../src/d1-engineering-lease.mjs';
import {readFreeCapacity} from '../src/d1-provider-capacity.mjs';
import {budgetSchema} from '../src/d1-ai-budget.mjs';
import {createQualifiedSkillEvidence} from '../src/qualified-skill-evidence.mjs';
import {createLeasedSkillRuntime} from '../src/leased-skill-runtime.mjs';
function fixture(t){
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());
 sql.exec([knowledgeSchema,engineeringLeaseSchema,budgetSchema].join(';'));
 const db={prepare(query){const s=sql.prepare(query);const bound=(params)=>({run:async()=>({meta:{changes:Number(s.run(...params).changes)}}),all:async()=>({results:s.all(...params)})});return {...bound([]),bind:(...args)=>bound(args)};}};
 return {sql,db};
}
const baseSha='a'.repeat(40);
test('knowledge persists with independent project keys',async t=>{
 const {db}=fixture(t),k=d1ProjectKnowledge(db);
 for(const projectId of ['p','q'])await k.insert({projectId,id:'d',type:'decision',text:projectId,baseSha});
 assert.equal((await k.list('p'))[0].text,'p');
 assert.equal((await k.list('q'))[0].text,'q');
 await assert.rejects(k.insert({projectId:'p',id:'d',type:'decision',text:'duplicate',baseSha}));
});
test('repository lease excludes other projects and wrong owners',async t=>{
 const {db}=fixture(t),a=d1EngineeringLease(db),b=d1EngineeringLease(db);
 const scope={repository:'bmkamel/bmk-badp',projectId:'p',taskId:'t'};
 const lease=await a.acquire(scope);assert.ok(lease);
 assert.equal(await b.acquire({...scope,repository:'BMKAMEL/BMK-BADP',projectId:'q'}),null);
 assert.equal(await b.release({...lease,token:'wrong'}),false);
 assert.equal(await a.release(lease),true);
 assert.ok(await b.acquire({...scope,projectId:'q'}));
});
test('capacity reads current UTC rows without reservation',async t=>{
 const {db,sql}=fixture(t);
 sql.exec("INSERT INTO ai_daily_budget VALUES ('groq',CAST(unixepoch()/86400 AS INTEGER),8,40000)");
 sql.exec("INSERT INTO ai_daily_budget VALUES ('openrouter-free',CAST(unixepoch()/86400 AS INTEGER),8,40000)");
 const result=await readFreeCapacity({db,configured:[{id:'cerebras',verifiedFree:true},{id:'workers-ai',verifiedFree:true}]});
 assert.deepEqual(result.candidates.map(x=>x.provider),['cerebras','workers-ai']);
 assert.equal(sql.prepare('SELECT count(*) AS n FROM ai_daily_budget').get().n,2,'capacity discovery does not reserve or mutate quota');
});
test('evidence loader denies stale and unverified qualification',async()=>{
 const scope={projectId:'p',taskId:'t',repository:'bmkamel/bmk-badp',baseSha,task:'patch'};
 const qualification={engine:'opencode',version:'1.19.6',baseSha,trusted:true,isolationPassed:true,protocolPassed:true,liveModelPassed:true,independentEditPassed:true};
 const s={trustedVerifier:true,skillId:'OPC-002',version:'1.0.0',engine:'opencode',projectId:'p',baseSha,artifactDigest:'a'.repeat(64),checks:{'scope-validated':true,'independent-tests':true,'review-required':true}};
 let e={...scope,qualification,skillEvidence:[s]};
 const adapter=createQualifiedSkillEvidence({load:async()=>({opencode:e})});
 assert.deepEqual((await adapter.get(scope)).opencode.verifiedSkillIds,['OPC-002']);
 e={...e,qualification:{...qualification,independentEditPassed:false}};
 assert.deepEqual(Object.keys(await adapter.get(scope)),[]);
});
test('leased runtime releases on denied execution and prevents duplicate runs',async t=>{
 const {db}=fixture(t),leases=d1EngineeringLease(db);
 const scope={projectId:'p',taskId:'t',repository:'bmkamel/bmk-badp'};
 const runtime=createLeasedSkillRuntime({leases,projects:{get:async()=>({id:'p',repository:scope.repository,agentExecutionEnabled:true,allowedEngines:[]})},verification:{get:async()=>({})},runner:{run:async()=>{throw Error('unexpected');}},audit:{append:async()=>{}}});
 const input={projectId:'p',taskId:'t',task:'patch',job:{repository:scope.repository,baseSha}};
 const lease=await leases.acquire(scope);
 await assert.rejects(runtime.run(input),/repository_busy/);
 await leases.release(lease);
 await assert.rejects(runtime.run(input),/no_qualified_skill_engine/);
 assert.ok(await leases.acquire(scope));
});
