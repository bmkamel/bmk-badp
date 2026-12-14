import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {companyRoster} from '../src/company-roster.mjs';
import {leadership,reportsTo} from '../src/company-leadership.mjs';
import {skillFor} from '../preview/team-skills.mjs';
import {runDeterministicRole} from '../src/deterministic-roles.mjs';
import {checkRoleBoundary} from '../src/specialist-checks.mjs';
import {staffReview,departmentReview} from '../scripts/department-review.mjs';

const read=p=>readFileSync(p,'utf8');
const specialists=['database-administrator','application-security','cybersecurity-analyst'];
for(const id of specialists)test('Qualification evidence for '+id,()=>{
 const result=runDeterministicRole(id);
 assert.deepEqual(result,{role:id,execution:'deterministic',passed:true,evidence:'fixture:'+id,error:null,modelRequests:0});
});
test('each position has a distinct bilingual practice and reaches the GM without reporting cycles',()=>{
 assert.equal(new Set(companyRoster.map(r=>skillFor(r.id).en)).size,44);
 for(const r of companyRoster){
  assert.ok(skillFor(r.id).ar.length>20);
  const seen=new Set([r.id]);
  let id=reportsTo(r);
  while(id!=='owner'){
   assert.ok(leadership[id]&&!seen.has(id),r.id);
   seen.add(id);id=leadership[id].reportsTo;
  }
  assert.ok(seen.has('company-director'));
 }
 assert.equal(checkRoleBoundary([...companyRoster,{id:'extra',access:'admin'}]),false);
});
function fixture(){
 const ledger=JSON.parse(read('config/qualified-roles.json'));
 for(const id of specialists)ledger.roles[id]={wave:4,run:'12345678',qualifiedAt:'2026-12-14',execution:'deterministic'};
 return {ledger,qualified:Object.keys(ledger.roles),requests:specialists.map(id=>({id,work:id}))};
}
test('HR appointments require independent evidence and a qualified supervising manager; release does not revoke admission',()=>{
 const input=fixture();
 const approved=staffReview(input);
 assert.equal(approved.appointed.length,3);
 assert.equal(approved.approvedBy,'staffing-scout');
 assert.equal(staffReview({...input,qualified:input.qualified.filter(id=>id!=='company-director')}).appointed.length,3,'routine staffing does not wait for GM');
 input.requests.push(input.requests[0]);
 assert.equal(staffReview(input).held[0].reason,'duplicate_assignment');
 input.qualified=input.qualified.filter(id=>id!=='quality-lead'&&id!=='database-administrator');
 const next=staffReview({...input,previous:approved.appointed});
 assert.equal(next.appointed.length,1);
 assert.equal(next.released.length,2);
 assert.ok(input.ledger.roles['application-security']);
 assert.throws(()=>staffReview({...input,qualified:[]}),/reviewer_missing/);
});
test('specialists produce separate evidence for the department handoff',async()=>{
 const {ledger,qualified}=fixture(),notes=[];
 const query=async sql=>sql.includes('agent_roles')?qualified.map(role_id=>({role_id})):sql.includes('sqlite_master')?[{name:'team_request_state'}]:[];
 const review=await departmentReview({query,base:'f'.repeat(40),read:p=>p.includes('qualified-roles')?JSON.stringify(ledger):read(p),activity:async(...a)=>notes.push(a),proposals:[]});
 assert.equal(review.outcomes.filter(o=>o.passed).length,3);
 assert.equal(review.reports.length,3);
 assert.ok(review.reports.every(r=>r.passed===r.assigned&&r.reportTo));
 for(const id of specialists)assert.ok(notes.some(([actor,phase])=>actor===id&&phase==='verify'));
});
