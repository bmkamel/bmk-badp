import {execFileSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import {nativeLocalDigest,nativeLocalEnvelope,nativeLocalPath,selectNativeLocalKind} from '../src/native-open-weight.mjs';
import {openWeightProbeSource,qualifyOpenModel} from '../src/open-weight-models.mjs';
const revision=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8',timeout:5000}).trim();
import {cpuProfile,llamaResponseFormat} from './open-weight-cpu-manifest.mjs';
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
 candidate=result.message.content;
 return candidate;
};
try{
 const live=process.argv[3]==='--native-proposal';
 if(live&&(profile.id!=='qwen-coder-7b'||profile.digest!==nativeLocalDigest||
  process.env.GITHUB_REPOSITORY!=='bmkamel/bmk-badp'||process.env.GITHUB_REF!=='refs/heads/main'||
  process.env.GITHUB_SHA!==revision||!process.env.RUNNER_TEMP))throw Error('native_proposal_scope_denied');
 const source=live?execFileSync('git',['show',revision+':'+nativeLocalPath],{encoding:'utf8',timeout:5000,maxBuffer:350000}):openWeightProbeSource;
 const kind=live?selectNativeLocalKind(source):undefined;
 if(live&&!kind)throw Error('no_scoped_native_task');
 const proof=await qualifyOpenModel({id:profile.id,revision,source,infer,kind});
 if(live){
  const packet=nativeLocalEnvelope({base:revision,run:process.env.GITHUB_RUN_ID,attempt:process.env.GITHUB_RUN_ATTEMPT,source,kind,proposal:candidate});
  writeFileSync(process.env.RUNNER_TEMP+'/native-open-weight.json',JSON.stringify(packet),{flag:'wx'});
 }
 console.log(JSON.stringify({...proof,digest:profile.digest,fixture:!live,...(live?{kind}:{}),backend:'llama-cpp-loopback'}));
}catch(error){console.error(error instanceof Error&&/^[a-z_]+$/.test(error.message)?error.message:'local_proof_failed');process.exitCode=1;}
