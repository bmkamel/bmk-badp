import {writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const sha=/^[a-f0-9]{40}$/;
const origin='https://badp-r1-preview.bmkamel.workers.dev';
const repo='bmkamel/bmk-badp';
export function classifyRelease({live, workflowRuns}={}){
 if(live?.status!=='ok'||!sha.test(live.sourceSha??'')||!Array.isArray(workflowRuns))throw Error('release_evidence_unavailable');
 const matched=workflowRuns
   .filter(run=>run?.name==='BADP Preview Deploy'&&run?.path==='.github/workflows/preview-deploy.yml'&&
      run.head_sha===live.sourceSha&&run.head_branch==='main'&&run.repository?.full_name===repo&&
      run.head_repository?.full_name===repo&&run.status==='completed'&&run.conclusion==='success'&&
      ['push','workflow_dispatch'].includes(run.event)&&Number.isSafeInteger(run.id)&&run.id>0)
   .sort((a,b)=>b.id-a.id)[0];
 return {sourceSha:live.sourceSha,healthObserved:true,correlatedDeployment:Boolean(matched),deploymentRun:matched?.id??null,
  agentProvenance:'not-inferred',executionAuthorized:false};
}
async function read(url,headers={}){
 const response=await fetch(url,{redirect:'error',headers,signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error('release_metadata_unavailable');
 return response.json();
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 if(process.env.GITHUB_REPOSITORY!==repo||!process.argv[2]?.startsWith(process.env.RUNNER_TEMP+'/'))throw Error('invalid_observer_scope');
 const live=await read(origin+'/api/health?team='+encodeURIComponent(process.env.GITHUB_RUN_ID??''));
 if(!sha.test(live.sourceSha??''))throw Error('release_evidence_unavailable');
 const token=process.env.GH_READ_TOKEN;
 const result=await read('https://api.github.com/repos/'+repo+'/actions/runs?head_sha='+live.sourceSha+'&per_page=30',
   {Accept:'application/vnd.github+json',...(token?{Authorization:'Bearer '+token}:{})});
 const evidence=classifyRelease({live,workflowRuns:result.workflow_runs});
 writeFileSync(process.argv[2],JSON.stringify(evidence,null,2),{flag:'wx'});
 console.log('BADP_TEAM_RELEASE_OBSERVATION '+JSON.stringify(evidence));
}
