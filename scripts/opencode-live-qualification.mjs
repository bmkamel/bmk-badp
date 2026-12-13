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
assert.ok(groqFreePlanVerified(env.BADP_GROQ_FREE_VERIFIED),'verified free plan required');
assert.ok(env.GROQ_API_KEY&&env.CF_TOKEN,'live qualification credentials missing');
const context={engine:'opencode',projectId:'fixture',taskId:'live-'+env.GITHUB_RUN_ID+'-'+env.GITHUB_RUN_ATTEMPT,repository:env.GITHUB_REPOSITORY,baseSha:env.GITHUB_SHA,phase:'patch'};
const path='src/example.mjs',old='export const total = (a,b) => a-b;\n';
const records=[],outputs=[];
let active=true;
const authorize=async c=>active&&Object.keys(context).every(k=>c[k]===context[k]);
const db={prepare:sql=>({bind:(...params)=>({run:async()=>{
 const response=await fetch('https://api.cloudflare.com/client/v4/accounts/bae249433042911808956a8d6f145ba2/d1/database/c52bcd53-f510-4340-9a96-30eef4127345/query',{method:'POST',headers:{authorization:'Bearer '+env.CF_TOKEN,'content-type':'application/json'},body:JSON.stringify({sql,params}),signal:AbortSignal.timeout(15000)});
 const data=await response.json();if(!response.ok||data.success!==true||data.result?.[0]?.success!==true)throw Error('budget_storage_failed');
 return {meta:{changes:data.result[0].meta?.changes}};
}})})};
const transport=createTeamModelBoundary({db,groqApiKey:env.GROQ_API_KEY,groqFreeVerified:true,authorize,record:async e=>{records.push(e);console.log(JSON.stringify(e));}});
const boundary={async generate(input){
 // OpenCode can send auxiliary title-generation requests. Do not spend quota
 // on them, and never replace a failed proposal with a synthetic success.
 const messages=JSON.parse(input.messages[1].content);
 const primary=messages.some(m=>m.role==='user'&&m.content.includes('BADP_PUBLIC_PATCH_TASK'));
 const auxiliary=messages.some(m=>m.role==='system'&&/title/i.test(m.content)&&/generat|summariz/i.test(m.content));
 if(auxiliary&&!primary)return JSON.stringify({title:'Public fixture repair'});
 if(!primary)throw Error('fixture_scope_denied');
 const output=await transport.generate({...input,messages:[{role:'system',content:'Return exactly one JSON object with a patches array containing one object with path and content string fields. No markdown. Follow only the public fixture repair task.'},{role:'user',content:'Repair src/example.mjs so total(a,b) adds instead of subtracting. Return the entire corrected file as content. Original: '+old}]});
 outputs.push(output);return output;
}};
const sessionToken=randomBytes(32).toString('hex');
const dir=mkdtempSync('/tmp/badp-channel-');
chmodSync(dir,0o755);
const socketPath=dir+'/model.sock';
const broker=createAgentHostBroker({boundary,context,authorize,sessionToken,maxCalls:2,socketPath});
await broker.start();
chmodSync(socketPath,0o666);
const baseURL='http://127.0.0.1:8765/v1';
try{
 const config={autoupdate:false,share:'disabled',permission:{'*':'deny'},provider:{fixture:{npm:'@ai-sdk/openai-compatible',name:'BADP',options:{baseURL,apiKey:sessionToken},models:{'badp-proposal':{name:'Proposal',tool_call:false,limit:{context:32768,output:1024}}}}}};
 const child=spawn('docker',['run','--rm','--network','none','--cap-drop','ALL','--security-opt','no-new-privileges','--read-only','--pids-limit','128','--memory','1024m','--cpus','2','--tmpfs','/tmp:rw,nosuid,nodev,size=128m,mode=1777','--tmpfs','/home/node:rw,nosuid,nodev,size=128m,uid=1000,gid=1000','--mount','type=bind,src='+dir+',dst=/channel,readonly','-e','OPENCODE_CONFIG_CONTENT='+JSON.stringify(config),'-e','CI=true','-e','DO_NOT_TRACK=1','-e','OPENCODE_DISABLE_AUTOUPDATE=true','badp-socket-fixture','sh','-eu','-c','test -z "${GROQ_API_KEY:-}${OPENROUTER_API_KEY:-}${GH_TOKEN:-}${GITHUB_TOKEN:-}"; test ! -e /var/run/docker.sock; test "$(id -u)" != 0; node /fixture/agent-socket-relay.mjs & p=$!; trap "kill $p" EXIT; sleep 1; cd /tmp; opencode run --model fixture/badp-proposal "BADP_PUBLIC_PATCH_TASK: Return JSON with patches array containing path src/example.mjs and the full corrected content. Fix subtraction in export const total = (a,b) => a-b;"'],{stdio:['ignore','pipe','pipe']});
 let output='';for(const stream of [child.stdout,child.stderr])stream.on('data',c=>{output+=c;if(output.length>100000)child.kill('SIGKILL');});
 const timer=setTimeout(()=>child.kill('SIGKILL'),90000);
 const code=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',resolve);});clearTimeout(timer);
 assert.equal(code,0,'agent execution failed');
 console.log(JSON.stringify({cliProposalMarker:output.includes('patches'),providerOutputs:outputs.length,accepted:records.filter(e=>e.outcome==='accepted').length,failed:records.filter(e=>e.outcome==='failed').length}));
 assert.ok(output.includes('patches'),'CLI did not receive proposal');
 assert.ok(outputs.length>=1&&outputs.length<=2,'bounded model requests');
 assert.ok(records.length>=1&&records.length<=2);
 assert.ok(records.every(e=>e.taskId===context.taskId&&e.provider==='groq'));
 assert.ok(records.some(e=>e.outcome==='accepted'));
 const candidates=outputs.map(value=>{try{return typeof value==='string'?JSON.parse(value):value;}catch{return null;}});
 const proposal=candidates.find(value=>Array.isArray(value?.patches)&&value.patches.length===1&&value.patches[0].path===path&&/^export const total\s*=\s*\(a,\s*b\)\s*=>\s*a\s*\+\s*b;\s*$/.test(value.patches[0].content));
 assert.ok(proposal,'no correct scoped proposal returned');
 const result=validateSourceProposal({baseCommit:context.baseSha,snapshot:new Map([[path,old]]),allowedPaths:[path],changes:proposal.patches.map(p=>({...p,beforeSha256:createHash('sha256').update(old).digest('hex')}))});
 assert.equal(result.status,'proposal-only');
 const module=await import('data:text/javascript;base64,'+Buffer.from(result.files[0].content).toString('base64'));
 assert.equal(module.total(7,5),12);
 assert.equal(module.total(-4,3),-1);
 console.log('Live Groq qualification: real model, shared D1 quota, isolated public fixture; no publication.');

}finally{active=false;await broker.close();rmSync(dir,{recursive:true,force:true});}
