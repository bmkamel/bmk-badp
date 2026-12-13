import {execFileSync} from 'node:child_process';
import {openWeightProbeSource,qualifyOpenModel} from '../src/open-weight-models.mjs';
const revision=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8',timeout:5000}).trim();
import {cpuProfile,llamaResponseFormat} from './open-weight-cpu-manifest.mjs';
const profile=cpuProfile(process.argv[2]??'qwen-coder-1.5b');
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
 const proof=await qualifyOpenModel({id:profile.id,revision,source:openWeightProbeSource,infer});
 console.log(JSON.stringify({...proof,digest:profile.digest,fixture:true,backend:'llama-cpp-loopback'}));
}catch(error){console.error(error instanceof Error&&/^[a-z_]+$/.test(error.message)?error.message:'local_proof_failed');process.exitCode=1;}
