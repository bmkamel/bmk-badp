import {nativeLocalDigest,isNativeLocalKind,nativeLocalProvider} from './native-open-weight.mjs';
// Only the trusted host supplies evidence read from GitHub and Cloudflare.
// A green audit is an observation, never authority to merge or publish.
export function auditNativeRelease(input) {
 const sha=s=>typeof s==='string'&&/^[a-f0-9]{40}$/.test(s);
 const gid=n=>Number.isSafeInteger(n)&&n>0;
 const repo='bmkamel/bmk-badp';
 const fail=reason=>Object.freeze({verified:false,reason});
 const {run,jobs,prepareLog,publishLog,pr,ciRuns,health}=input??{};
 if(!gid(run?.id)||run.name!=='BADP Engineering Queue'||run.path!=='.github/workflows/engineering-queue.yml'||run.repository?.full_name!==repo||run.head_repository?.full_name!==repo||run.head_branch!=='main'||!['push','workflow_dispatch','schedule'].includes(run.event)||!sha(run.head_sha))return fail('invalid_queue_run');
 if(run.status!=='completed'||run.conclusion!=='success'||!Array.isArray(jobs))return fail('queue_not_green');
 const exactJob=name=>{const found=jobs.filter(j=>j?.name===name),j=found[0];return found.length===1&&gid(j.id)&&j.run_id===run.id&&j.status==='completed'&&j.conclusion==='success'?j:null;};
 const prepare=exactJob('prepare'),verify=exactJob('verify'),publish=exactJob('publish');
 if(!prepare||!verify||!publish||new Set([prepare.id,verify.id,publish.id]).size!==3)return fail('required_jobs_not_green');
 const lines=(log,job)=>log?.jobId===job.id&&typeof log.text==='string'&&log.text.length<=262144?log.text.split(/\r?\n/).map(l=>l.replace(/^\d{4}-\d{2}-\d{2}T[\d:.]+Z /,'')):[];
 const prefix='BADP_NATIVE_SELF_CHANGE ';
 const marks=lines(prepareLog,prepare).filter(l=>l.startsWith(prefix));
 let mark;try{if(marks.length===1)mark=JSON.parse(marks[0].slice(prefix.length));}catch{}
 if(!mark||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(mark.taskId??'')||!/^dashboard-[a-z0-9-]{1,70}$/.test(mark.kind??'')||mark.base!==run.head_sha||!['BADP-reviewed-transform','openrouter-free','groq',nativeLocalProvider].includes(mark.provider)||!Array.isArray(mark.paths)||mark.paths.length<1||mark.paths.length>2||new Set(mark.paths).size!==mark.paths.length||mark.paths.some(p=>!['preview/chat-page.mjs','preview/engineering.mjs'].includes(p)))return fail('invalid_generation_provenance');
 if(mark.provider===nativeLocalProvider&&(mark.modelDigest!==nativeLocalDigest||!isNativeLocalKind(mark.kind)||mark.paths.length!==1||mark.paths[0]!=='preview/chat-page.mjs'))return fail('invalid_local_model_digest');
 const branch='badp/engineering-'+mark.taskId;
 if(!gid(pr?.number)||pr.merged!==true||!sha(pr.head?.sha)||!sha(pr.merge_commit_sha)||new Set([mark.base,pr.head.sha,pr.merge_commit_sha]).size!==3||pr.head.ref!==branch||pr.base?.ref!=='main'||pr.base.repo?.full_name!==repo||pr.head.repo?.full_name!==repo)return fail('invalid_pull_request');
 const ci=(Array.isArray(ciRuns)?ciRuns:[]).filter(x=>x?.name==='BADP CI'&&x.path==='.github/workflows/ci.yml'&&x.event==='pull_request'&&x.head_sha===pr.head.sha&&x.head_branch===branch&&x.repository?.full_name===repo&&x.head_repository?.full_name===repo&&gid(x.id)&&gid(x.run_attempt)).sort((a,b)=>b.id-a.id||b.run_attempt-a.run_attempt)[0];
 if(ci?.status!=='completed'||ci.conclusion!=='success')return fail('exact_pr_ci_not_green');
 const terminal=lines(publishLog,publish).filter(l=>l.startsWith('Verified deployment '));
 if(terminal.length!==1||terminal[0]!==`Verified deployment ${pr.merge_commit_sha} from PR ${pr.number}`)return fail('publication_log_mismatch');
 if(health?.status!=='ok'||health.sourceSha!==pr.merge_commit_sha)return fail('live_revision_mismatch');
 return Object.freeze({verified:true,modelGenerated:mark.provider!=='BADP-reviewed-transform',provider:mark.provider,taskId:mark.taskId,kind:mark.kind,run:run.id,pr:pr.number,ciRun:ci.id,prHead:pr.head.sha,mergeSha:pr.merge_commit_sha,releaseSha:health.sourceSha});
}
