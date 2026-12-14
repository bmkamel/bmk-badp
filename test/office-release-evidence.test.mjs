import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,cpSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {officeEvidenceKind,officeEvidencePath,officeEvidenceAnchor,officeEvidenceReplacement,officeEvidenceProposal,officeEvidencePresent,officeEvidenceMissing} from '../src/office-evidence-contract.mjs';
import {materializeDashboardCandidate,generateDashboardCandidate,verifyDashboardCandidate} from '../src/dashboard-task-engineering.mjs';

const current=readFileSync(new URL('../'+officeEvidencePath,import.meta.url),'utf8');
const original=officeEvidencePresent(current)?current.replace(officeEvidenceReplacement,()=>officeEvidenceAnchor):current;
const repo='https://github.com/bmkamel/bmk-badp';
const url=n=>repo+'/actions/runs/'+n;

test('bounded observability repair links real-format recorded QA and review evidence without granting publication',async()=>{
 assert.ok(officeEvidenceMissing(original));
 const proposal=officeEvidenceProposal(original);
 const sources={[officeEvidencePath]:original};
 const generated=await generateDashboardCandidate({kind:officeEvidenceKind,sources,record:()=>{throw Error('model usage forbidden for a reviewed transform');},fetcher:()=>{throw Error('network forbidden');}});
 assert.equal(generated.provider,'BADP-reviewed-transform');
 assert.equal(generated.proposal,proposal);
 const changed=materializeDashboardCandidate(officeEvidenceKind,sources,proposal);
 assert.equal(changed[officeEvidencePath],original.replace(officeEvidenceAnchor,()=>officeEvidenceReplacement));
 assert.ok(verifyDashboardCandidate(officeEvidenceKind,changed));
 assert.equal(officeEvidenceProposal(changed[officeEvidencePath]),null);
 assert.throws(()=>materializeDashboardCandidate(officeEvidenceKind,changed,proposal));
 const tampered=JSON.parse(proposal);tampered.patches[0].replace+='\n// unrelated change';
 assert.throws(()=>materializeDashboardCandidate(officeEvidenceKind,sources,JSON.stringify(tampered)));
 tampered.patches[0].path='preview/auth.mjs';
 assert.throws(()=>materializeDashboardCandidate(officeEvidenceKind,sources,JSON.stringify(tampered)));
 const dir=mkdtempSync(join(tmpdir(),'office-evidence-'));
 try{
  cpSync(new URL('../preview/',import.meta.url),join(dir,'preview'),{recursive:true});
  cpSync(new URL('../src/',import.meta.url),join(dir,'src'),{recursive:true});
  writeFileSync(join(dir,'preview/office-evidence-before.mjs'),original);
  writeFileSync(join(dir,'preview/office-evidence-after.mjs'),changed[officeEvidencePath]);
  const before=await import(pathToFileURL(join(dir,'preview/office-evidence-before.mjs')).href);
  const after=await import(pathToFileURL(join(dir,'preview/office-evidence-after.mjs')).href);
  const row={id:'task-a',kind:'test-task',status:'running',run_id:'123',pr:17,evidence:JSON.stringify({qaRun:url('234'),run:url('123'),review:{run:url('345')},runUrl:'https://untrusted.invalid/actions/runs/1'})};
  const old=before.buildAssignments([row])[0],next=after.buildAssignments([row])[0];
  assert.ok(!old.evidence.some(e=>e.url===url('234')));
  assert.deepEqual(next.evidence.map(e=>e.url),[repo+'/pull/17',url('123'),url('234'),url('345')]);
  assert.equal(next.shipped,false);
  assert.deepEqual({...next,evidence:old.evidence},old);
  for(const evidence of ['invalid JSON',JSON.stringify({run:{toString:null},review:{run:'https://untrusted.invalid/actions/runs/1'}}),null]){
   const input={id:'task-b',kind:'test-task',status:'queued',evidence};
   assert.deepEqual(after.buildAssignments([input]),before.buildAssignments([input]));
  }
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('research evidence admits one local repair through the existing director gate and stops after completion',async()=>{
 const {compare,decisions}=await import('../src/research-cycle.mjs');
 const {planAssignment,researchAssignment}=await import('../src/director-assignment.mjs');
 const base='a'.repeat(40);
 const read=path=>path===officeEvidencePath?original:readFileSync(new URL('../'+path,import.meta.url),'utf8');
 const charter=read('docs/operating-charter.md');
 const sources=[{name:'openhands',features:['observability']}];
 const {opportunities}=compare({base,read,inventory:[],sources});
 const gap=opportunities.find(o=>o.acceptanceTest===officeEvidenceKind);
 assert.ok(gap);
 assert.equal(decisions({base,charter,opportunities:[gap],openKinds:[]})[0].decision,'approved');
 const plan=planAssignment({base,charter,opportunities:[gap]});
 assert.equal(plan.kind,officeEvidenceKind);
 assert.deepEqual(plan.allowedFiles,[officeEvidencePath]);
 assert.equal(researchAssignment(plan,{base,charter}).technical.actor,'reliability-architect');
 const completed=path=>path===officeEvidencePath?original.replace(officeEvidenceAnchor,()=>officeEvidenceReplacement):read(path);
 assert.ok(!compare({base,read:completed,inventory:[],sources}).opportunities.some(o=>o.acceptanceTest===officeEvidenceKind));
 assert.equal(planAssignment({base,charter:'not authorized',opportunities:[gap]}),null);
});
