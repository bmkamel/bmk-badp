import test from 'node:test';
import assert from 'node:assert/strict';
import {auditNativeRelease} from '../src/native-release-audit.mjs';
const repo={full_name:'bmkamel/bmk-badp'},base='a'.repeat(40),head='b'.repeat(40),release='c'.repeat(40),taskId='d9a17aa0-f449-4635-ad29-5f874e979af6',branch='badp/engineering-'+taskId;
const marker=provider=>'2026-12-13T12:23:49.331Z BADP_NATIVE_SELF_CHANGE '+JSON.stringify({taskId,kind:'dashboard-composer-hint-contrast',base,provider,paths:['preview/chat-page.mjs']});
const green={status:'completed',conclusion:'success'};
const good={run:{id:100,name:'BADP Engineering Queue',path:'.github/workflows/engineering-queue.yml',repository:repo,head_repository:repo,head_branch:'main',event:'push',head_sha:base,...green},jobs:['prepare','verify','publish'].map((name,i)=>({id:101+i,run_id:100,name,...green})),prepareLog:{jobId:101,text:marker('BADP-reviewed-transform')},publishLog:{jobId:103,text:`2026-12-13T12:25:08.317Z Verified deployment ${release} from PR 162`},pr:{number:162,merged:true,head:{ref:branch,sha:head,repo},base:{ref:'main',repo},merge_commit_sha:release},ciRuns:[{id:201,run_attempt:1,name:'BADP CI',path:'.github/workflows/ci.yml',event:'pull_request',head_sha:head,head_branch:branch,repository:repo,head_repository:repo,...green}],health:{status:'ok',sourceSha:release}};
test('native release audit distinguishes reviewed transform and model provenance',()=>{
 assert.equal(auditNativeRelease(good).verified,true);
 assert.equal(auditNativeRelease(good).modelGenerated,false);
 assert.equal(auditNativeRelease({...good,prepareLog:{jobId:101,text:marker('openrouter-free')}}).modelGenerated,true);
});
test('native release audit rejects wrong-head CI, stale live release and unbound logs',()=>{
 for(const [sample,reason] of [
 [{...good,ciRuns:[{...good.ciRuns[0],head_sha:base}]},'exact_pr_ci_not_green'],
 [{...good,ciRuns:[...good.ciRuns,{...good.ciRuns[0],run_attempt:2,conclusion:'failure'}]},'exact_pr_ci_not_green'],
 [{...good,health:{status:'ok',sourceSha:base}},'live_revision_mismatch'],
 [{...good,publishLog:{...good.publishLog,jobId:999}},'publication_log_mismatch'],
 [{...good,prepareLog:{jobId:101,text:marker('groq')+'\n'+marker('groq')}},'invalid_generation_provenance'],
 ])assert.deepEqual(auditNativeRelease(sample),{verified:false,reason});
});
