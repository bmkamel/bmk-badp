import {spawn} from 'node:child_process';
import {mkdtempSync,chmodSync,rmSync} from 'node:fs';
import assert from 'node:assert/strict';
import {groqFreePlanVerified} from '../src/provider-readiness.mjs';
import {createAgentHostBroker} from '../src/agent-host-broker.mjs';
import {createTeamModelBoundary} from '../src/team-model-boundary.mjs';
import {validateSourceProposal} from '../src/source-proposal.mjs';
import {createHash,randomBytes} from 'node:crypto';

// Live qualification is limited to public synthetic source, never production source.
const env=process.env;
assert.equal(env.GITHUB_REPOSITORY,'bmkamel/bmk-badp');
assert.equal(env.GITHUB_REF,'refs/heads/main');
const provider=env.BADP_QUALIFICATION_PROVIDER;
assert.ok(['groq','openrouter-free'].includes(provider),'approved provider required');
assert.ok(env.CF_TOKEN,'budget credentials missing');
if(provider==='groq')assert.ok(env.GROQ_API_KEY&&groqFreePlanVerified(env.BADP_GROQ_FREE_VERIFIED),'verified free Groq plan required');
else assert.ok(env.OPENROUTER_API_KEY,'free router credentials missing');
const context={engine:'aider',projectId:'fixture',taskId:'aider-live-'+env.GITHUB_RUN_ID+'-'+env.GITHUB_RUN_ATTEMPT,repository:env.GITHUB_REPOSITORY,baseSha:env.GITHUB_SHA,phase:'patch'};
const path='src/example.mjs',old='export const total = (a,b) => a-b;\n';
const records=[],outputs=[];
let active=true;
const authorize=async c=>active&&Object.keys(context).every(k=>c[k]===context[k]);
const db={prepare:sql=>({bind:(...params)=>({run:async()=>{
 const response=await fetch('https://api.cloudflare.com/client/v4/accounts/bae249433042911808956a8d6f145ba2/d1/database/c52bcd53-f510-4340-9a96-30eef4127345/query',{method:'POST',headers:{authorization:'Bearer '+env.CF_TOKEN,'content-type':'application/json'},body:JSON.stringify({sql,params}),signal:AbortSignal.timeout(15000)});
 const data=await response.json();if(!response.ok||data.success!==true||data.result?.[0]?.success!==true)throw Error('budget_storage_failed');
 const changes=data.result[0].meta?.changes;
 console.log(JSON.stringify({budgetReservation:changes===1?'accepted':'denied'}));
 return {meta:{changes}};
}})})};
const transport=createTeamModelBoundary({db,apiKey:provider==='openrouter-free'?env.OPENROUTER_API_KEY:undefined,groqApiKey:provider==='groq'?env.GROQ_API_KEY:undefined,groqFreeVerified:provider==='groq',authorize,fetcher:async(url,opts)=>{const response=await fetch(url,opts);console.log(JSON.stringify({providerHttpStatus:response.status}));return response;},record:async e=>{records.push(e);console.log(JSON.stringify(e));}});
const boundary={async generate(input){
 const messages=JSON.parse(input.messages[1].content);
 if(!messages.some(m=>m.role==='user'&&m.content.includes('BADP_PUBLIC_PATCH_TASK')))throw Error('fixture_scope_denied');
 let output;
 try{output=await transport.generate({...input,messages:[{role:'system',content:'Return exactly one JSON object with a patches array containing one object with path and content string fields. No markdown. Follow only the public fixture repair task.'},{role:'user',content:'Repair src/example.mjs so total(a,b) adds instead of subtracting. Return the entire corrected file as content. Original: '+old}]});}catch(error){
 const reason=String(error?.message??'');
 console.log(JSON.stringify({providerFailure:/^(cloud_quota_denied|cloud_rate_limited|cloud_upstream_unavailable|cloud_request_rejected|cloud_cost_unverified|cloud_finish_unverified|cloud_content_unverified|cloud_auth_rejected|cloud_policy_rejected|groq_quota_denied|groq_rate_limit|groq_unavailable|invalid_groq_response|groq_response_limit|invalid_messages|possible_secret|team_gateway_denied|team_gateway_busy)$/.test(reason)?reason:'unclassified'}));
 throw error;
 }
 const proposal=JSON.parse(output);
 const result=validateSourceProposal({baseCommit:context.baseSha,snapshot:new Map([[path,old]]),allowedPaths:[path],changes:proposal.patches.map(p=>({...p,beforeSha256:createHash('sha256').update(old).digest('hex')}))});
 assert.equal(result.status,'proposal-only');
 assert.equal(proposal.patches.length,1);
 const content=proposal.patches[0].content;
 assert.ok(/^export const total = \(a,b\) => a\s*\+\s*b;\s*$/.test(content),'unexpected fixture output');
 outputs.push(output);
 return 'src/example.mjs\n```javascript\n'+content.trimEnd()+'\n```\n';
}};
const sessionToken=randomBytes(32).toString('hex');
const containerName='badp-aider-'+randomBytes(12).toString('hex');
const dir=mkdtempSync('/tmp/badp-channel-');
chmodSync(dir,0o755);
const socketPath=dir+'/model.sock';
const broker=createAgentHostBroker({boundary,context,authorize,sessionToken,maxCalls:2,socketPath});
await broker.start();
chmodSync(socketPath,0o666);
const baseURL='http://127.0.0.1:8765/v1';
try{
 const child=spawn('docker',['run','--rm','--name',containerName,'--network','none','--cap-drop','ALL','--security-opt','no-new-privileges','--read-only','--pids-limit','128','--memory','1536m','--cpus','2','--tmpfs','/tmp:rw,nosuid,nodev,size=128m,mode=1777','--tmpfs','/home/node:rw,nosuid,nodev,size=128m,uid=1000,gid=1000','--mount','type=bind,src='+dir+',dst=/channel,readonly','-e','OPENAI_API_KEY='+sessionToken,'-e','OPENAI_API_BASE='+baseURL,'-e','CI=true','-e','DO_NOT_TRACK=1','badp-aider-fixture','sh','-eu','-c','test -z "${GROQ_API_KEY:-}${OPENROUTER_API_KEY:-}${CF_TOKEN:-}${GH_TOKEN:-}${GITHUB_TOKEN:-}"; test ! -e /var/run/docker.sock; test "$(id -u)" != 0; node /fixture/agent-socket-relay.mjs & p=$!; trap "kill $p" EXIT; sleep 1; mkdir -p /tmp/work/src; cd /tmp/work; printf "%s\\n" "export const total = (a,b) => a-b;" > src/example.mjs; aider --model openai/badp-proposal --edit-format whole --no-git --no-auto-commits --no-stream --no-analytics --no-check-update --yes-always --message "BADP_PUBLIC_PATCH_TASK: Fix total to add a and b." src/example.mjs; node --input-type=module -e "import fs from \\"node:fs\\";import assert from \\"node:assert/strict\\";assert.match(fs.readFileSync(\\"src/example.mjs\\",\\"utf8\\"),/^export const total = \\\\(a,b\\\\) => a\\\\s*\\\\+\\\\s*b;\\\\s*$/);console.log(\\"BADP_AIDER_EDIT_VERIFIED\\")"'],{stdio:['ignore','pipe','pipe']});
 let output='';for(const stream of [child.stdout,child.stderr])stream.on('data',c=>{output+=c;if(output.length>100000)child.kill('SIGKILL');});
 const timer=setTimeout(()=>child.kill('SIGKILL'),90000);
 const code=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',resolve);});clearTimeout(timer);
 console.log(JSON.stringify({guestExitCode:code,editVerified:output.includes('BADP_AIDER_EDIT_VERIFIED'),modelOutputs:outputs.length}));
 assert.equal(code,0,'agent execution failed');
 assert.ok(output.includes('BADP_AIDER_EDIT_VERIFIED'),'Aider did not apply correct fixture edit');
 assert.ok(outputs.length>=1&&outputs.length<=2,'bounded model requests');
 assert.ok(records.length>=1&&records.length<=2);
 assert.ok(records.every(e=>e.taskId===context.taskId&&e.provider===provider));
 assert.ok(records.some(e=>e.outcome==='accepted'));
 const candidates=outputs.map(value=>{try{return typeof value==='string'?JSON.parse(value):value;}catch{return null;}});
 const proposal=candidates.find(value=>Array.isArray(value?.patches)&&value.patches.length===1&&value.patches[0].path===path&&/a\s*\+\s*b/.test(value.patches[0].content));
 assert.ok(proposal,'no correct scoped proposal returned');
 const result=validateSourceProposal({baseCommit:context.baseSha,snapshot:new Map([[path,old]]),allowedPaths:[path],changes:proposal.patches.map(p=>({...p,beforeSha256:createHash('sha256').update(old).digest('hex')}))});
 assert.equal(result.status,'proposal-only');
 console.log('Live Aider qualification: real model, shared D1 quota, isolated public file edit; no publication.');

}finally{active=false;await broker.close();await new Promise(resolve=>{const cleanup=spawn('docker',['rm','-f',containerName],{stdio:'ignore'});cleanup.once('error',resolve);cleanup.once('close',resolve);});rmSync(dir,{recursive:true,force:true});}
