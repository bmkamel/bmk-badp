import {pathToFileURL} from 'node:url';
const manifest=Object.freeze(Object.fromEntries([
 ['qwen-coder-1.5b','qwen-coder-1.5b-pinned','Qwen/Qwen2.5-Coder-1.5B-Instruct-GGUF','f86cb2c1fa58255f8052cc32aeede1b7482d4361','qwen2.5-coder-1.5b-instruct-q4_k_m.gguf','cc324af070c2ecbfd324a30884d2f951a7ff756aba85cb811a6ec436933bb046',1117320768,2048,96],
 ['qwen-coder-7b','qwen-coder-7b-pinned','Qwen/Qwen2.5-Coder-7B-Instruct-GGUF','13fb94bfda8c8cf22497dc57b78f391a9acb426a','qwen2.5-coder-7b-instruct-q4_k_m.gguf','509287f78cb4d4cf6b3843734733b914b2c158e43e22a7f4bf5e963800894d3c',4683073536,5632,256],
 ['gpt-oss-20b','gpt-oss-20b-pinned','ggml-org/gpt-oss-20b-GGUF','41e8a94d15d62070b36cf4553a0250717ecf46b8','gpt-oss-20b-MXFP4.gguf','27cd6c432c7672cb812a92f611cf3ba7bbc35928262bb1e1253ff4ee6ae35901',12109566624,13312,512],
 ['qwen3-coder-30b','qwen3-coder-30b-pinned','ggml-org/Qwen3-Coder-30B-A3B-Instruct-GGUF','ef85c7f175f00be8af4e1de0c14e59ce7e5d0db3','Qwen3-Coder-30B-A3B-Instruct-Q4_K_M.gguf','f6050b4da22869aa3fb9d94bb3314e9fc5a027d4741c1f97761c387d6b2b2335',17988419552,19456,384],
].map(([id,alias,repo,rev,file,digest,bytes,memoryMiB,tokens])=>
 [id,Object.freeze({id,alias,url:'https://huggingface.co/'+repo+'/resolve/'+rev+'/'+file,digest,bytes,memoryMiB,tokens})])));
export function cpuProfile(id){
 if(!Object.hasOwn(manifest,id))throw Error('unknown_cpu_profile');
 return manifest[id];
}
// llama.cpp b6500 expects the schema inside response_format.json_schema.
export const llamaResponseFormat=schema=>({type:'json_schema',json_schema:{name:'badp_local_qualification',schema,strict:true}});
export function verifyCapacity(profile,{diskBytes,memKiB}){
 if(!Number.isSafeInteger(diskBytes)||!Number.isSafeInteger(memKiB)||diskBytes<profile.bytes+536870912||memKiB<profile.memoryMiB*1024)
  throw Error('insufficient_cpu_runner_capacity');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const [id,disk,mem]=process.argv.slice(2);
  const profile=cpuProfile(id);
  verifyCapacity(profile,{diskBytes:Number(disk),memKiB:Number(mem)});
  console.log([profile.alias,profile.url,profile.digest,profile.bytes].join('\n'));
 }catch(error){console.error(error.message);process.exitCode=1;}
}
