import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyRelease} from '../scripts/team-release-observation.mjs';
const sourceSha='1'.repeat(40);
const live={status:'ok',sourceSha};
const r={id:123,name:'BADP Preview Deploy',path:'.github/workflows/preview-deploy.yml',status:'completed',conclusion:'success',event:'workflow_dispatch',head_branch:'main',
 head_sha:sourceSha,repository:{full_name:'bmkamel/bmk-badp'},head_repository:{full_name:'bmkamel/bmk-badp'}};
test('release monitoring correlates only exact live SHA and trusted deployment, never execution permission',()=>{
 assert.deepEqual(classifyRelease({live,workflowRuns:[r]}),{sourceSha,healthObserved:true,correlatedDeployment:true,deploymentRun:123,agentProvenance:'not-inferred',executionAuthorized:false});
 for(const mutation of [{event:'pull_request'},{head_sha:'2'.repeat(40)},{path:'.github/workflows/fake.yml'},{head_branch:'dev'},{conclusion:'failure'},{head_repository:{full_name:'another/bmk-badp'}}]){
  assert.equal(classifyRelease({live,workflowRuns:[{...r,...mutation}]}).correlatedDeployment,false);
 }
 assert.throws(()=>classifyRelease({live:{status:'ok',sourceSha:'no'},workflowRuns:[]}),/release_evidence_unavailable/);
});
