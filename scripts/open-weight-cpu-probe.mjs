import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {nativeLocalDigest,nativeLocalEnvelope,nativeLocalPath,nativeLocalKind,selectNativeLocalKind} from '../src/native-open-weight.mjs';
import {openWeightProbeSource,qualifyOpenModel} from '../src/open-weight-models.mjs';
const revision=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8',timeout:5000}).trim();
import {cpuProfile,llamaResponseFormat} from './open-weight-cpu-manifest.mjs';
import {reviewCompanyCandidate,releaseDirectorDigest} from '../src/company-release-manager.mjs';
import {mobileSendAnchor} from '../src/dashboard-task-engineering.mjs';
import {previewReleasePaths,reviewWorkspacePreview} from '../src/workspace-preview-release.mjs';
const profile=cpuProfile(process.argv[2]??'qwen-coder-1.5b');
let candidate;
const infer=async({messages,schema})=>{
 const response=await fetch('http://127.0.0.1:18739/v1/chat/completions',{
  method:'POST',redirect:'error',signal:AbortSignal.timeout(150000),headers:{'content-type':'application/json'},
  body:JSON.stringify({model:profile.alias,messages,max_tokens:profile.tokens,temperature:0,response_format:llamaResponseFormat(schema)}),
 });
 if(!response.ok)throw Error('local_proof_request_failed');
 const data=await response.json();
 const result=data.choices?.[0];
 if(data.model!==profile.alias||result?.finish_reason!=='stop'||result.message?.tool_calls?.length||
    typeof result.message?.content!=='string')throw Error('invalid_local_proof_output');
 return result.message.content;
};
try{
 if(process.argv[3]==='--workspace-preview-director'){
  const {GITHUB_REPOSITORY,GITHUB_EVENT_NAME,GITHUB_RUN_ID,GITHUB_RUN_ATTEMPT,RUNNER_TEMP,REVIEW_BASE,REVIEW_HEAD,REVIEW_QA_HEAD,REVIEW_PR}=process.env;
  if(GITHUB_REPOSITORY!=='bmkamel/bmk-badp'||GITHUB_EVENT_NAME!=='pull_request'||!/^[1-9][0-9]{0,9}$/u.test(REVIEW_PR??'')||revision!==REVIEW_HEAD||
   !RUNNER_TEMP||profile.id!=='gpt-oss-20b'||profile.digest!==releaseDirectorDigest||!(/^[a-f0-9]{40}$/.test(REVIEW_BASE??'')))
   throw Error('workspace_preview_director_identity_mismatch');
  const git=args=>execFileSync('git',args,{encoding:'utf8',timeout:5000,maxBuffer:420000});
  const base=REVIEW_BASE,head=revision;
  const changedPaths=git(['diff','--no-ext-diff','--name-only',base,head]).trim().split('\n');
  const patch=git(['diff','--no-ext-diff','--binary',base,head,'--',...previewReleasePaths]);
  const page=git(['show',head+':preview/chat-page.mjs']);
  const route=git(['show',head+':preview/chat.mjs']);
  const worker=git(['show',head+':preview/worker.mjs']);
  const lines=(text,choose)=>text.split('\n').filter(line=>choose.test(line)).join('\n');
  const snippets=[
   lines(page,/iframe id="workspace-preview-frame"|previewFrame\.src|link\.href = .*preview/),
   route.slice(route.indexOf('const match = /^'),route.indexOf('const run = await store.getRun',route.indexOf('const match = /^'))).trim(),
   'Worker protects chat routes before route dispatch: '+(worker.includes("!await authenticated(request,env)")&&worker.includes("return chatRoute(request,env,context,headers)"))+
    '; dashboard frame-src self: '+worker.includes("frame-src 'self'")+'; top-level responses are cache no-store: '+worker.includes("'Cache-Control':'no-store'"),
  ];
  const approval=await reviewWorkspacePreview({pullRequest:Number(REVIEW_PR),base,head,qaHead:REVIEW_QA_HEAD,run:GITHUB_RUN_ID,attempt:GITHUB_RUN_ATTEMPT,changedPaths,patch,snippets,infer});
  writeFileSync(RUNNER_TEMP+'/workspace-preview-approval.json',JSON.stringify(approval),{flag:'wx'});
  console.log('BADP_WORKSPACE_PREVIEW_DIRECTOR '+JSON.stringify(approval));
  process.exit(0);
 }
 const managerMode=['--director-review','--director-fixture'].includes(process.argv[3]);
 if(managerMode){
  const sandbox=process.argv[3]==='--director-fixture';
  if(profile.id!=='gpt-oss-20b'||profile.digest!==releaseDirectorDigest||(!sandbox&&
    (process.env.GITHUB_REPOSITORY!=='bmkamel/bmk-badp'||process.env.GITHUB_REF!=='refs/heads/main'||
     process.env.GITHUB_SHA!==revision||!process.env.RUNNER_TEMP)))throw Error('native_director_scope_denied');
  const run=process.env.GITHUB_RUN_ID??'1',attempt=process.env.GITHUB_RUN_ATTEMPT??'1';
  const body=sandbox?JSON.stringify({id:'director-fixture',kind:nativeLocalKind,base:revision,paths:[nativeLocalPath],
   proposal:JSON.stringify({patches:[{path:nativeLocalPath,find:mobileSendAnchor,
    replace:mobileSendAnchor+'\n@media (max-width: 560px) { #send { width: 100%; min-height: 52px; } }'}]})}):
   readFileSync(process.env.RUNNER_TEMP+'/engineering-candidate.json','utf8');
  const source=sandbox?openWeightProbeSource:execFileSync('git',['show',revision+':'+nativeLocalPath],{encoding:'utf8',timeout:5000,maxBuffer:350000});
  if(sandbox)await qualifyOpenModel({id:profile.id,revision,source,infer});
  const approval=await reviewCompanyCandidate({body,base:revision,run,attempt,source,infer});
  if(!sandbox)writeFileSync(process.env.RUNNER_TEMP+'/company-director-approval.json',JSON.stringify(approval),{flag:'wx'});
  console.log('BADP_COMPANY_DIRECTOR '+JSON.stringify({...approval,fixture:sandbox,productionAuthorized:false}));
  process.exit(0);
 }
 const live=process.argv[3]==='--native-proposal';
 if(live&&(profile.id!=='qwen-coder-7b'||profile.digest!==nativeLocalDigest||
  process.env.GITHUB_REPOSITORY!=='bmkamel/bmk-badp'||process.env.GITHUB_REF!=='refs/heads/main'||
  process.env.GITHUB_SHA!==revision||!process.env.RUNNER_TEMP))throw Error('native_proposal_scope_denied');
 const source=live?execFileSync('git',['show',revision+':'+nativeLocalPath],{encoding:'utf8',timeout:5000,maxBuffer:350000}):openWeightProbeSource;
 const kind=live?selectNativeLocalKind(source):undefined;
 if(live&&!kind)throw Error('no_scoped_native_task');
 const proof=await qualifyOpenModel({id:profile.id,revision,source,infer,kind,onProposal:proposal=>{candidate=proposal;}});
 if(live){
  const packet=nativeLocalEnvelope({base:revision,run:process.env.GITHUB_RUN_ID,attempt:process.env.GITHUB_RUN_ATTEMPT,source,kind,proposal:candidate});
  writeFileSync(process.env.RUNNER_TEMP+'/native-open-weight.json',JSON.stringify(packet),{flag:'wx'});
 }
 console.log(JSON.stringify({...proof,digest:profile.digest,fixture:!live,...(live?{kind}:{}),backend:'llama-cpp-loopback'}));
}catch(error){console.error(error instanceof Error&&/^[a-z_]+$/.test(error.message)?error.message:'local_proof_failed');process.exitCode=1;}
