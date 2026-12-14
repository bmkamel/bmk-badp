const delay = ms => new Promise(resolve=>setTimeout(resolve,ms));

export async function waitForPullRequestCheck({checkRunsForCommit,commitSha,checkName='BADP CI',maxAttempts=24,pause=delay}={}) {
  if(typeof checkRunsForCommit!=='function'||typeof pause!=='function'||!/^[a-f0-9]{40}$/.test(commitSha??'')||
    typeof checkName!=='string'||checkName.length<1||checkName.length>100||
    !Number.isSafeInteger(maxAttempts)||maxAttempts<1||maxAttempts>60) throw Error('invalid_check_gate');
  for(let attempt=0;attempt<maxAttempts;attempt++) {
    const result=await checkRunsForCommit(commitSha);
    const checks=(Array.isArray(result?.check_runs)?result.check_runs:[])
      .filter(check=>check?.name===checkName&&check?.head_sha===commitSha)
      .sort((a,b)=>String(a.started_at??a.created_at??'').localeCompare(String(b.started_at??b.created_at??'')));
    const check=checks.at(-1);
    if(check?.status==='completed') {
      if(check.conclusion!=='success') throw Error('required_check_failed');
      return {name:checkName,sha:commitSha,conclusion:'success'};
    }
    if(attempt+1<maxAttempts) await pause(5000);
  }
  throw Error('required_check_timeout');
}

 // Match the trusted workflow run, not its differently named job check.
 // A push run, a different branch/repository, or a similarly named workflow
 // never grants permission to merge.
// Only these trusted PR workflows can gate a queue merge. The workspace preview
// gate reviews queue PRs that touch the private preview; its director job must
// succeed (a run whose jobs were skipped never counts).
export const trustedPullRequestWorkflows=Object.freeze({
 ci:Object.freeze({name:'BADP CI',path:'.github/workflows/ci.yml'}),
 workspacePreview:Object.freeze({name:'BADP Workspace Preview Release',path:'.github/workflows/workspace-preview-release.yml',requiredJob:'director-approval'}),
});
export async function waitForPullRequestWorkflow({workflowRunsForCommit,commitSha,repository,branch,maxAttempts=24,pause=delay,interval=5000,workflow=trustedPullRequestWorkflows.ci,jobsForRun}={}){
 if(!Object.values(trustedPullRequestWorkflows).includes(workflow)||!Number.isSafeInteger(interval)||interval<1000||interval>15000||
    (workflow.requiredJob&&typeof jobsForRun!=='function'))throw Error('invalid_check_gate');
 if(typeof workflowRunsForCommit!=='function'||typeof pause!=='function'||!/^[a-f0-9]{40}$/.test(commitSha??'')||
    !/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(repository??'')||
    !/^badp\/engineering-[a-f0-9-]{36}$/.test(branch??'')||
    !Number.isSafeInteger(maxAttempts)||maxAttempts<1||maxAttempts>60)throw Error('invalid_check_gate');
 for(let attempt=0;attempt<maxAttempts;attempt++){
  const result=await workflowRunsForCommit(commitSha);
  const runs=(Array.isArray(result?.workflow_runs)?result.workflow_runs:[]).filter(run=>
   run?.name===workflow.name&&run.path===workflow.path&&run.event==='pull_request'&&
   run.head_sha===commitSha&&run.head_branch===branch&&run.repository?.full_name===repository&&
   run.head_repository?.full_name===repository&&Number.isSafeInteger(run.id)&&run.id>0&&
   Number.isSafeInteger(run.run_attempt)&&run.run_attempt>0)
   .sort((a,b)=>a.id-b.id||a.run_attempt-b.run_attempt);
  const run=runs.at(-1);
  if(run?.status==='completed'){
   if(run.conclusion!=='success')throw Error(run.conclusion==='action_required'?'required_check_approval':'required_check_failed');
   if(workflow.requiredJob){
    const jobs=(await jobsForRun(run.id,run.run_attempt))?.jobs;
    const job=(Array.isArray(jobs)?jobs:[]).filter(j=>j?.name===workflow.requiredJob);
    if(job.length!==1||job[0].status!=='completed'||job[0].conclusion!=='success')throw Error('required_review_missing');
   }
   return {name:workflow.name,sha:commitSha,conclusion:'success',runId:run.id,runAttempt:run.run_attempt};
  }
  if(attempt+1<maxAttempts)await pause(interval);
 }
 throw Error('required_check_timeout');
}
