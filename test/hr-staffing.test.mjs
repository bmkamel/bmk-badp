import {test} from 'node:test';
import assert from 'node:assert/strict';
import {assembleSpecialtySquad} from '../src/company-orchestration.mjs';
import {officeState} from '../preview/office-state.mjs';

const request={requestId:'task-two',specialty:'mobile-observability',revision:'a'.repeat(40)};
test('HR produces a stable candidate charter with no automatic admission or authority',()=>{
 const a=assembleSpecialtySquad(request);
 const b=assembleSpecialtySquad({...request,requestId:'task-three'});
 assert.equal(a.owner,'staffing-scout');
 assert.equal(a.candidate.id,b.candidate.id);
 assert.equal(a.candidate.reportsTo,a.owner);
 assert.ok(a.candidate.skills.includes('frontend'));
 assert.ok(a.candidate.requiredExperience.length);
 assert.equal(a.candidate.status,'pending_qualification');
 assert.equal(a.candidate.executionAuthorized,false);
 assert.equal(a.repositoryWrite,false);
 assert.equal(a.productionAuthorized,false);
 assert.equal(assembleSpecialtySquad({...request,idleSlots:0}).candidate,undefined);
 assert.equal(assembleSpecialtySquad({...request,specialty:'accessibility'}).status,'covered-by-roster');
});
test('office counts actual observed role outcomes separately from qualification',()=>{
 const role_id='frontend-engineer';
 const row=(id,state,phase='implement',ended_at=99)=>({id,role_id,state,phase,started_at:90,ended_at,run_id:String(id)});
 const state=officeState({now:100,qualifiedRows:[{role_id,qualified:1}],activity:[
  row(1,'done'),row(2,'failed'),row(3,'done','qualify'),row(4,'running','implement',null),row(5,'done','implement',120),
 ]});
 const p=state.colleagues.find(r=>r.id===role_id).performance;
 assert.deepEqual([p.samples,p.completed,p.failed,p.next],[2,1,1,'review_failure']);
 const missing=state.colleagues.find(r=>r.id==='company-director').performance;
 assert.deepEqual([missing.samples,missing.next],[0,'qualify']);
});
