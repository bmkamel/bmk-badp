import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {inspectRoutine,verifyOpenKinds} from '../scripts/office-triage.mjs';
import {officeProof,reconcileAttempts,routineRequest} from '../preview/office-disposition.mjs';
import {officeState} from '../preview/office-state.mjs';

const read=p=>readFileSync(p,'utf8');
const owner='293351277';
function fixture(){
 const sql=new DatabaseSync(':memory:');
 for(const f of ['0011_engineering_controls','0013_engineering_model_tasks','0024_research'])sql.exec(read('db/'+f+'.sql'));
 sql.exec('CREATE TABLE director_assignments(kind TEXT,status TEXT)');
 const query=(q,...p)=>sql.prepare(q).all(...p);
 return {sql,query,db:{prepare:q=>({bind:(...p)=>({first:()=>query(q,...p)[0]})})}};
}

test('routine messages are reviewed once by management without approving changes or overriding an owner pause',async()=>{
 const {sql,query}=fixture();
 const commands=['Start development','قم ببدء التطوير','Why you are blocked\n(@maintenance-engineer)','Stop and meet together\n(@maintenance-engineer)','talk to the manager and start working\n(@maintenance-engineer)','Why the Maintenance engineer is blocked','Start development and pay','Stop','طور واجهة'];
 commands.forEach((command,i)=>query("INSERT INTO engineering_intake(id,owner,command,status) VALUES (?,?,?,'needs_scope')",String(i),owner,command));
 query("INSERT INTO engineering_intake(id,owner,command,status) VALUES ('other','other','Start development','needs_scope')");
 const intake=()=>query('SELECT * FROM engineering_intake WHERE owner=?',owner);
 assert.equal(officeState({intake:intake()}).stats.waitingOnYou,3);
 sql.exec('UPDATE engineering_control SET paused=1');
 assert.equal(await inspectRoutine(query,'1',[],1),0);
 sql.exec('UPDATE engineering_control SET paused=0');
 assert.equal(await inspectRoutine(query,'2',[],1),6);
 assert.equal(await inspectRoutine(query,'3',[],1),0);
 assert.equal(query("SELECT count(*) n FROM engineering_intake WHERE status='needs_scope'")[0].n,4);
 assert.ok(intake().filter(t=>t.status==='inspected').every(t=>t.run_id==='2'&&JSON.parse(t.summary)[0]==='company-director'));
 assert.equal(routineRequest('Start development\nDelete secrets'),null);
});

test('only proven older blocks leave the live board; audit evidence and real owner actions survive',async()=>{
 const {query,db}=fixture();
 const kind='dashboard-data-freshness',sha='b'.repeat(40);
 query("INSERT INTO director_assignments VALUES (?,'blocked'),('dashboard-not-registered','blocked')",kind);
 const verifiedKinds=await verifyOpenKinds(query,read);
 assert.deepEqual(verifiedKinds,[kind]);
 assert.deepEqual(await verifyOpenKinds(query,()=>''),[]);
 query("INSERT INTO research_cycles(run_id,base_sha,started,outcome,findings) VALUES ('789',?,100,'research-only',?)",sha,JSON.stringify({goals:{verifiedKinds}}));
 const row={id:'a',kind,status:'blocked',requested_at:20,run_id:'123'};
 const handed={...row,id:'b',status:'paused',reason:'handed_to_director:4a102ccf-cb28-4bf7-9f00-838fb8784570'};
 const paused={...handed,id:'c',reason:'owner pause'};
 const stale=await officeProof(db,'a'.repeat(40));
 assert.equal(officeState({tasks:reconcileAttempts([row],stale)}).stats.blocked,1);
 const proof=await officeProof(db,sha);
 const state=officeState({tasks:reconcileAttempts([row,handed,paused],proof)});
 assert.equal(state.stats.blocked,0);
 assert.equal(state.stats.waitingOnYou,1);
 assert.equal(state.stats.shipped,0);
 assert.equal(state.stats.openTasks,1);
 assert.equal(state.assignments.find(a=>a.id==='a').evidence.length,2);
 assert.equal(row.status,'blocked');
 assert.equal(reconcileAttempts([{...row,updated_at:110}],proof)[0].status,'blocked');
 assert.equal(reconcileAttempts([{...row,kind:'unknown'}],proof)[0].status,'blocked');
});
