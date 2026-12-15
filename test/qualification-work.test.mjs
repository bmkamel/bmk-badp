import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {companyRoster} from '../src/company-roster.mjs';
import {planQualificationWork,runQualificationWork,qualificationWip} from '../scripts/qualification-work.mjs';
const base='a'.repeat(40),qualified=companyRoster.map(r=>r.id);
const gap=(id,priority)=>({gap:id,priority,decision:'qualification_required',contract:null,acceptance:'Reviewed acceptance criteria'});
const proposals=[gap('benchmark-version history',1),gap('benchmark-visual edits',2),gap('benchmark-observability',3),gap('benchmark-mcp',4),gap('benchmark-security scan',5),gap('untrusted; touch /tmp/a',0)];
test('qualification staffing pulls highest priority disjoint qualified pairs within capacity',()=>{
 const p=planQualificationWork({proposals,qualified});
 assert.equal(p.work.length,qualificationWip);
 assert.equal(new Set(p.work.flatMap(x=>[x.lead,x.reviewer])).size,qualificationWip*2);
 assert.equal(p.work[0].gap,'benchmark-version history');
 assert.ok(p.work.every(x=>x.executionAuthorized===false&&x.practice.en&&x.practice.ar&&existsSync('test/'+x.suite+'.test.mjs')));
 assert.ok(p.deferred.some(x=>x.reason==='reviewed_exercise_missing'));
 const missing=planQualificationWork({proposals:[proposals[0]],qualified:qualified.filter(id=>id!=='browser-qa')});
 assert.equal(missing.work.length,0);assert.equal(missing.deferred[0].reason,'staff_not_qualified');
 assert.equal(planQualificationWork({proposals:[{...proposals[0],contract:{}}],qualified}).work.length,0);
});
test('baseline evidence is bounded, shared, revision-specific and never authorizes implementation',async()=>{
 const notes=[],calls=[];
 const options={base,proposals,qualified,activity:async(...a)=>notes.push(a),execute:async suite=>{calls.push(suite);return suite==='virtual-office'?0:4;}};
 const first=await runQualificationWork(options);
 assert.equal(first.outcomes.length,3);assert.equal(calls.length,2,'shared baseline suite runs once');
 assert.equal(notes.length,3);
 assert.equal(first.outcomes.filter(x=>x.state==='baseline_failed').length,1);
 assert.ok(first.outcomes.every(x=>x.executionAuthorized===false&&x.reviewStatus==='required'));
 const next=await runQualificationWork({...options,previous:first.outcomes});
 // Same-base passes carry forward so lane eligibility persists across cycles;
 // the failed baseline is not carried and stays deferred for repair.
 assert.ok(first.outcomes.filter(x=>x.state==='baseline_passed').every(x=>next.outcomes.some(o=>o.gap===x.gap&&o.state==='baseline_passed')));
 assert.ok(next.outcomes.every(x=>x.base===base&&x.state==='baseline_passed'));
 assert.ok(next.deferred.some(x=>x.reason==='baseline_repair_required'));
 const newBase=await runQualificationWork({...options,base:'b'.repeat(40),previous:first.outcomes});
 assert.equal(newBase.outcomes[0].gap,first.outcomes[0].gap);
 assert.ok(proposals.every(x=>x.decision==='qualification_required'));
});

test('production qualification feeds three distinct coding lanes before duplicate paths',()=>{
 const result=planQualificationWork({proposals,qualified,laneDiversity:true});
 assert.deepEqual(result.work.map(x=>x.gap),['benchmark-version history','benchmark-observability','benchmark-mcp']);
 assert.equal(result.work.find(x=>x.gap==='benchmark-mcp').suite,'agent-protocol');
 assert.equal(new Set(result.work.flatMap(x=>[x.lead,x.reviewer])).size,6);
 assert.ok(result.work.every(x=>x.executionAuthorized===false));
 const next=planQualificationWork({proposals,qualified,laneDiversity:true,previous:result.work.map(x=>({...x,state:'baseline_passed'}))});
 assert.ok(next.work.some(x=>x.gap==='benchmark-visual edits'));
});

