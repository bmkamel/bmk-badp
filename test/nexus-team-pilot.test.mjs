import test from 'node:test';
import assert from 'node:assert/strict';
import {createNexusTicket,gateNexusCandidate,nexusRoles} from '../src/nexus-team-pilot.mjs';

const repo='bmkamel/bmk-smart-erp';
const baseSha='a'.repeat(40), candidateSha='b'.repeat(40), taskId='NEXUS-01';
const paths=['src/erp.ts'];
const ticket=createNexusTicket({taskId,baseSha,requirements:['P2P-01'],paths,implementerRole:'operations',accountingImpact:true});
const record=role=>({role,status:'pass',taskId,repository:repo,baseSha,candidateSha,artifactDigest:'c'.repeat(64),reviewer:role+'_runner'});
const evidence=['qa','controls','accounting'].map(record);
const request={candidateSha,author:'implementation_runner',changedPaths:paths,evidence};

test('role outputs are defined and any eligible candidate stays sandbox-only',()=>{
  assert.equal(Object.keys(nexusRoles).length,11);
  assert.deepEqual(gateNexusCandidate(ticket,request),{status:'eligible_for_release_review',productionAllowed:false});
});
test('missing accounting review fails closed',()=>assert.equal(gateNexusCandidate(ticket,{...request,evidence:evidence.slice(0,2)}).reason,'missing_or_invalid_accounting'));
test('stale evidence from another candidate is blocked',()=>{
  const e=[{...evidence[0],candidateSha:'d'.repeat(40)},...evidence.slice(1)];
  assert.equal(gateNexusCandidate(ticket,{...request,evidence:e}).reason,'missing_or_invalid_qa');
});
test('implementation author cannot review under different letter case',()=>{
  const e=[{...evidence[0],reviewer:request.author.toUpperCase()},...evidence.slice(1)];
  assert.equal(gateNexusCandidate(ticket,{...request,evidence:e}).reason,'missing_or_invalid_qa');
});
test('reviews cannot be reused from another project or task',()=>{
  for (const override of [{repository:'other/project'},{taskId:'NEXUS-02'}]) {
    const e=[evidence[0],{...evidence[1],...override},evidence[2]];
    assert.equal(gateNexusCandidate(ticket,{...request,evidence:e}).reason,'missing_or_invalid_controls');
  }
});
test('out of scope files and traversal are rejected',()=>{
  assert.equal(gateNexusCandidate(ticket,{...request,changedPaths:['src/other.ts']}).reason,'invalid_candidate');
  assert.throws(()=>createNexusTicket({...ticket,paths:['src/../config.ts']}),/invalid_nexus_ticket/);
});
