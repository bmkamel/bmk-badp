import {spawn} from 'node:child_process';
import {mkdtempSync,chmodSync,rmSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createAgentHostBroker} from '../src/agent-host-broker.mjs';
import {createTeamModelBoundary} from '../src/team-model-boundary.mjs';
import {validateSourceProposal} from '../src/source-proposal.mjs';
import {createHash,randomBytes} from 'node:crypto';

const context={engine:'opencode',projectId:'fixture',taskId:'fixture-task',repository:'bmkamel/bmk-badp',baseSha:'a'.repeat(40),phase:'patch'};
const path='src/example.mjs',old='export const total = (a,b) => a-b;\n';
const proposal=JSON.stringify({patches:[{path,content:'export const total = (a,b) => a+b;\n'}]});
const calls=[],records=[],reservations=[];
const authorize=async c=>Object.keys(context).every(k=>c[k]===context[k]);
const db={prepare:()=>({bind:(...args)=>({run:async()=>{reservations.push(args);return {meta:{changes:1}};}})})};
const boundary=createTeamModelBoundary({db,apiKey:'fixture-not-secret',authorize,record:async e=>records.push(e),fetcher:async(url,opts)=>{
 const body=JSON.parse(opts.body);
 assert.equal(url,'https://openrouter.ai/api/v1/chat/completions');
 assert.deepEqual(body.provider.max_price,{prompt:0,completion:0,request:0});
 calls.push(body);
 return Response.json({usage:{cost:0},choices:[{finish_reason:'stop',message:{content:proposal}}]});
}});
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
 const child=spawn('docker',['run','--rm','--network','none','--cap-drop','ALL','--security-opt','no-new-privileges','--read-only','--pids-limit','128','--memory','1024m','--cpus','2','--tmpfs','/tmp:rw,nosuid,nodev,size=128m,mode=1777','--tmpfs','/home/node:rw,nosuid,nodev,size=128m,uid=1000,gid=1000','--mount','type=bind,src='+dir+',dst=/channel,readonly','-e','OPENCODE_CONFIG_CONTENT='+JSON.stringify(config),'-e','CI=true','-e','DO_NOT_TRACK=1','-e','OPENCODE_DISABLE_AUTOUPDATE=true','badp-socket-fixture','sh','-eu','-c','test -z "${GROQ_API_KEY:-}${OPENROUTER_API_KEY:-}${GH_TOKEN:-}${GITHUB_TOKEN:-}"; test ! -e /var/run/docker.sock; test "$(id -u)" != 0; node /fixture/agent-socket-relay.mjs & p=$!; trap "kill $p" EXIT; sleep 1; cd /tmp; opencode run --model fixture/badp-proposal "Propose a JSON patch to fix subtraction in this public fixture: export const total = (a,b) => a-b;"'],{stdio:['ignore','pipe','pipe']});
 let output='';for(const stream of [child.stdout,child.stderr])stream.on('data',c=>{output+=c;if(output.length>100000)child.kill('SIGKILL');});
 const timer=setTimeout(()=>child.kill('SIGKILL'),90000);
 const code=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',resolve);});clearTimeout(timer);
 console.log(output.slice(-4000));assert.equal(code,0);
 assert.ok(output.includes('a+b'),'CLI did not receive proposed fix');
 assert.ok(calls.length>=1&&calls.length<=2,'bounded CLI requests');assert.equal(reservations.length,calls.length);assert.equal(records.length,calls.length);
 assert.ok(records.every(e=>e.taskId===context.taskId&&e.outcome==='accepted'&&e.reportedCost===0));

 console.log('Metered CLI requests: '+calls.length);
 const result=validateSourceProposal({baseCommit:context.baseSha,snapshot:new Map([[path,old]]),allowedPaths:[path],changes:JSON.parse(proposal).patches.map(p=>({...p,beforeSha256:createHash('sha256').update(old).digest('hex')}))});
 assert.equal(result.status,'proposal-only');
 console.log('Cross-container socket fixture passed; synthetic provider only; dedicated read-only socket directory mount.');
}finally{await broker.close();rmSync(dir,{recursive:true,force:true});}
