import test from 'node:test';
import assert from 'node:assert/strict';
import {waitForPullRequestCheck,waitForPullRequestWorkflow,trustedPullRequestWorkflows} from '../src/pull-request-gate.mjs';

const sha='a'.repeat(40);

test('merge gate waits for the matching pull request CI check to pass',async()=>{
  let calls=0,waits=0;
  const result=await waitForPullRequestCheck({commitSha:sha,maxAttempts:3,pause:async()=>{waits++;},checkRunsForCommit:async()=>{
    calls++;
    return {check_runs:calls===1?[]:[{name:'BADP CI',head_sha:sha,status:'completed',conclusion:'success'}]};
  }});
  assert.deepEqual(result,{name:'BADP CI',sha,conclusion:'success'});
  assert.equal(calls,2);
  assert.equal(waits,1);
});

test('merge gate rejects failed checks and checks for another commit',async()=>{
  await assert.rejects(waitForPullRequestCheck({commitSha:sha,checkRunsForCommit:async()=>({check_runs:[
    {name:'BADP CI',head_sha:sha,status:'completed',conclusion:'failure'}
  ]})}),{message:'required_check_failed'});
  await assert.rejects(waitForPullRequestCheck({commitSha:sha,maxAttempts:1,checkRunsForCommit:async()=>({check_runs:[
    {name:'BADP CI',head_sha:'b'.repeat(40),status:'completed',conclusion:'success'}
  ]})}),{message:'required_check_timeout'});
});

test('merge gate does not accept an older success while the latest run is active',async()=>{
  await assert.rejects(waitForPullRequestCheck({commitSha:sha,maxAttempts:1,checkRunsForCommit:async()=>({check_runs:[
    {name:'BADP CI',head_sha:sha,status:'completed',conclusion:'success',started_at:'2026-01-01T00:00:00Z'},
    {name:'BADP CI',head_sha:sha,status:'in_progress',conclusion:null,started_at:'2026-01-02T00:00:00Z'}
  ]})}),{message:'required_check_timeout'});
});

const repo='bmkamel/bmk-badp',branch='badp/engineering-08e87824-5145-4bdd-93f9-a2e9a5872828';
const workflow={id:49005159652,run_attempt:2,name:'BADP CI',path:'.github/workflows/ci.yml',event:'pull_request',
 head_sha:sha,head_branch:branch,repository:{full_name:repo},head_repository:{full_name:repo},status:'completed',conclusion:'success'};
const gate=(runs)=>waitForPullRequestWorkflow({commitSha:sha,repository:repo,branch,maxAttempts:1,workflowRunsForCommit:async()=>({workflow_runs:runs})});
test('publication gate accepts the exact successful trusted PR workflow run',async()=>{
 assert.deepEqual(await gate([workflow]),{name:'BADP CI',sha,conclusion:'success',runId:workflow.id,runAttempt:2});
});
test('publication gate refuses approval-required, failed, unrelated or superseded runs',async()=>{
 await assert.rejects(gate([{...workflow,conclusion:'action_required'}]),/required_check_approval/);
 await assert.rejects(gate([{...workflow,conclusion:'failure'}]),/required_check_failed/);
 for(const change of [{event:'push'},{path:'.github/workflows/other.yml'},{head_sha:'b'.repeat(40)},{head_branch:'other'},{head_repository:{full_name:'other/repo'}},{repository:{full_name:'other/repo'}}]){
  await assert.rejects(gate([{...workflow,...change}]),/required_check_timeout/);
 }
 await assert.rejects(gate([workflow,{...workflow,run_attempt:3,status:'in_progress',conclusion:null}]),/required_check_timeout/);
});

test('a queue merge that touches the preview also waits for the workspace director job to succeed',async()=>{
 const preview={...workflow,name:'BADP Workspace Preview Release',path:'.github/workflows/workspace-preview-release.yml'};
 const wait=(runs,jobs)=>waitForPullRequestWorkflow({commitSha:sha,repository:repo,branch,maxAttempts:1,workflow:trustedPullRequestWorkflows.workspacePreview,
  workflowRunsForCommit:async()=>({workflow_runs:runs}),jobsForRun:async()=>({jobs})});
 const approved=[{name:'independent-qa',status:'completed',conclusion:'success'},{name:'director-approval',status:'completed',conclusion:'success'}];
 assert.equal((await wait([preview],approved)).name,'BADP Workspace Preview Release');
 await assert.rejects(wait([preview],[{...approved[1],conclusion:'skipped'}]),/required_review_missing/,'a skipped director never counts');
 await assert.rejects(wait([preview],[]),/required_review_missing/);
 await assert.rejects(wait([workflow],approved),/required_check_timeout/,'CI cannot stand in for the preview review');
 await assert.rejects(waitForPullRequestWorkflow({commitSha:sha,repository:repo,branch,workflow:{name:'BADP CI',path:'.github/workflows/ci.yml'},workflowRunsForCommit:async()=>({})}),/invalid_check_gate/,'only the frozen trusted workflows are accepted');
 await assert.rejects(waitForPullRequestWorkflow({commitSha:sha,repository:repo,branch,workflow:trustedPullRequestWorkflows.workspacePreview,workflowRunsForCommit:async()=>({})}),/invalid_check_gate/,'the director job must be checked');
});
