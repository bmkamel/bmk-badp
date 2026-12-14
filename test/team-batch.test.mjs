import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,existsSync} from 'node:fs';
import {suites,runBatch} from '../scripts/team-batch.mjs';
import {officeRoster} from '../preview/office-roster.mjs';
import {buildProof} from '../scripts/release-proof.mjs';
import {officeProof,reconcileAttempts} from '../preview/office-disposition.mjs';

const base='a'.repeat(40),run='101';
const read=path=>readFileSync(path,'utf8');
test('deployed proof works before the next director run without suppressing regressions or newer failures',async()=>{
 const proof=buildProof(base,run,read);
 const kind='dashboard-data-freshness';
 assert.ok(proof.kinds.includes(kind));
 const db={prepare(){throw Error('no cycle')}};
 const row={kind,status:'blocked',requested_at:proof.started-1};
 const resolve=async (sha,p,item=row)=>reconcileAttempts([item],await officeProof(db,sha,p))[0].status;
 assert.equal(await resolve(base,proof),'historical');
 assert.equal(await resolve('b'.repeat(40),proof),'blocked');
 assert.equal(await resolve(base,buildProof(base,run,()=>'')),'blocked');
 assert.equal(await resolve(base,proof,{...row,requested_at:proof.started}),'blocked');
 assert.equal(await resolve(base,proof,{...row,kind:'unregistered'}),'blocked');
});

test('role batches use distinct suites, respect pauses and withdrawals, and only retry failed checks',async()=>{
 const db=new DatabaseSync(':memory:');
 const query=(q,...p)=>db.prepare(q).all(...p);
 for(const file of ['0011_engineering_controls','0022_agent_activity'])db.exec(read('db/'+file+'.sql'));
 const roles=officeRoster.map(r=>r.id).sort();
 assert.deepEqual(Object.keys(suites).sort(),roles);
 assert.equal(new Set(Object.values(suites)).size,roles.length);
 for(const role of roles){
  assert.ok(existsSync('test/'+suites[role]+'.test.mjs'));
  query('INSERT INTO agent_roles(role_id,qualified) VALUES (?,1)',role);
 }
 let active=0,max=0;
 const execute=async role=>{
  max=Math.max(++active,max);
  await new Promise(resolve=>setImmediate(resolve));active--;
  return role===roles[2]?0:1;
 };
 db.exec('UPDATE engineering_control SET paused=1');
 assert.deepEqual(await runBatch(query,{base,run,execute}),[]);
 db.exec('UPDATE engineering_control SET paused=0');
 query('UPDATE agent_roles SET qualified=0 WHERE role_id=?',roles[0]);
 const args={base,run,admitted:roles.slice(0,-1),execute};
 const results=await runBatch(query,args);
 assert.equal(results.length,roles.length-2);
 assert.equal(max,6);
 assert.equal(query("select * from agent_activity where state='failed'").length,1);
 assert.equal((await runBatch(query,{...args,execute:async()=>2})).length,1);
 assert.deepEqual(await runBatch(query,args),[]);
});
