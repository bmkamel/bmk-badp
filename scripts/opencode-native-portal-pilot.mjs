import {spawn} from 'node:child_process';
import {mkdtempSync,chmodSync,rmSync,readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createAgentHostBroker} from '../src/agent-host-broker.mjs';
import {createTeamModelBoundary} from '../src/team-model-boundary.mjs';
import {createHash,randomBytes} from 'node:crypto';

// Review-only proposal for the public native portal. No private source or production data.
const env=process.env;
assert.equal(env.GITHUB_REPOSITORY,'bmkamel/bmk-badp');
assert.equal(env.GITHUB_REF,'refs/heads/main');
assert.ok(env.OPENROUTER_API_KEY&&env.CF_TOKEN,'live qualification credentials missing');
const context={engine:'opencode',projectId:'native-badp-portal',taskId:'live-'+env.GITHUB_RUN_ID+'-'+env.GITHUB_RUN_ATTEMPT,repository:env.GITHUB_REPOSITORY,baseSha:env.GITHUB_SHA,phase:'patch'};
const path='preview/chat-page.mjs', old=readFileSync(path,'utf8');
assert.ok(old.includes('id="composer"')&&old.includes('id="engineering-history"'),'native workspace controls missing');
const outputPath=env.BADP_PORTAL_OUTPUT;
assert.ok(outputPath&&outputPath.startsWith(env.RUNNER_TEMP+'/'),'review artifact destination missing');
const records=[],outputs=[];
let active=true;
const authorize=async c=>active&&Object.keys(context).every(k=>c[k]===context[k]);
const db={prepare:sql=>({bind:(...params)=>({run:async()=>{
 const response=await fetch('https://api.cloudflare.com/client/v4/accounts/bae249433042911808956a8d6f145ba2/d1/database/c52bcd53-f510-4340-9a96-30eef4127345/query',{method:'POST',headers:{authorization:'Bearer '+env.CF_TOKEN,'content-type':'application/json'},body:JSON.stringify({sql,params}),signal:AbortSignal.timeout(15000)});
 const data=await response.json();if(!response.ok||data.success!==true||data.result?.[0]?.success!==true)throw Error('budget_storage_failed');
 return {meta:{changes:data.result[0].meta?.changes}};
}})})};
const transport=createTeamModelBoundary({db,apiKey:env.OPENROUTER_API_KEY,authorize,record:async e=>{records.push(e);console.log(JSON.stringify(e));}});
const boundary={async generate(input){
 // OpenCode can send auxiliary title-generation requests. Do not spend quota
 // on them, and never replace a failed proposal with a synthetic success.
 const messages=JSON.parse(input.messages[1].content);
 const primary=messages.some(m=>m.role==='user'&&m.content.includes('BADP_NATIVE_PORTAL_TASK'));
 const auxiliary=messages.some(m=>m.role==='system'&&/title/i.test(m.content)&&/generat|summariz/i.test(m.content));
 if(auxiliary&&!primary)return JSON.stringify({title:'Public fixture repair'});
 if(!primary)throw Error('fixture_scope_denied');
 const output=await transport.generate({...input,messages:[
  {role:'system',content:'Return only JSON object {"patches":[{"path":"preview/chat-page.mjs","content":"<JSON-encoded design object>"}]}. No tool calls and no extra prose. The inner design object must have precisely these keys: palette, navigation, sidebar, radius, gutter, breakpoint. Use palette slate, ink, or teal; navigation bar or rail; sidebar start or end; radius integer 12 through 24; gutter integer 16 through 32; breakpoint integer 880 through 1100.'},
  {role:'user',content:'Redesign the entire public BADP portal as a professional Lovable-inspired development workspace (not just task cards). Choose a coherent palette, navigation style, responsive breakpoint, corner radius, and spacing. The main workspace holds the user request composer and conversation/preview evidence; the secondary workspace holds real task counters, filters, and history. The sidebar position must be logical relative to language direction. At phone widths put the composer before task monitoring, stack the layout, and keep key controls reachable. Preserve all existing functions, Arabic RTL/English LTR, and light/dark themes. Pick concrete values using the exact JSON schema given above.'}
 ]});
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
 const child=spawn('docker',['run','--rm','--network','none','--cap-drop','ALL','--security-opt','no-new-privileges','--read-only','--pids-limit','128','--memory','1024m','--cpus','2','--tmpfs','/tmp:rw,nosuid,nodev,size=128m,mode=1777','--tmpfs','/home/node:rw,nosuid,nodev,size=128m,uid=1000,gid=1000','--mount','type=bind,src='+dir+',dst=/channel,readonly','-e','OPENCODE_CONFIG_CONTENT='+JSON.stringify(config),'-e','CI=true','-e','DO_NOT_TRACK=1','-e','OPENCODE_DISABLE_AUTOUPDATE=true','badp-socket-fixture','sh','-eu','-c','test -z "${GROQ_API_KEY:-}${OPENROUTER_API_KEY:-}${GH_TOKEN:-}${GITHUB_TOKEN:-}"; test ! -e /var/run/docker.sock; test "$(id -u)" != 0; node /fixture/agent-socket-relay.mjs & p=$!; trap "kill $p" EXIT; sleep 1; cd /tmp; opencode run --model fixture/badp-proposal "BADP_NATIVE_PORTAL_TASK: Return the full workspace JSON design decisions as plain text. Never invoke tools."'],{stdio:['ignore','pipe','pipe']});
 let output='';for(const stream of [child.stdout,child.stderr])stream.on('data',c=>{output+=c;if(output.length>100000)child.kill('SIGKILL');});
 const timer=setTimeout(()=>child.kill('SIGKILL'),90000);
 const code=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',resolve);});clearTimeout(timer);
 assert.equal(code,0,'agent execution failed');
 console.log(JSON.stringify({cliProposalMarker:output.includes('palette'),providerOutputs:outputs.length,accepted:records.filter(e=>e.outcome==='accepted').length,failed:records.filter(e=>e.outcome==='failed').length}));
 assert.ok(output.includes('palette'),'CLI did not receive workspace proposal');
 assert.ok(outputs.length>=1&&outputs.length<=2,'bounded model requests');
 assert.ok(records.length>=1&&records.length<=2);
 assert.ok(records.every(e=>e.taskId===context.taskId&&e.provider==='openrouter-free'&&e.reportedCost===0));
 assert.ok(records.some(e=>e.outcome==='accepted'));
 const candidates=outputs.map(raw=>{try{
  const wrapper=typeof raw==='string'?JSON.parse(raw):raw;
  if(!wrapper||Object.keys(wrapper).join(',')!=='patches'||!Array.isArray(wrapper.patches)||wrapper.patches.length!==1||wrapper.patches[0]?.path!==path||typeof wrapper.patches[0].content!=='string')return null;
  return JSON.parse(wrapper.patches[0].content);
 }catch{return null;}});
 const between=(value,min,max)=>Number.isInteger(value)&&value>=min&&value<=max;
 const design=candidates.find(v=>v&&Object.keys(v).sort().join(',')==='breakpoint,gutter,navigation,palette,radius,sidebar'
   &&['slate','ink','teal'].includes(v.palette)&&['bar','rail'].includes(v.navigation)&&['start','end'].includes(v.sidebar)
   &&between(v.breakpoint,880,1100)&&between(v.gutter,16,32)&&between(v.radius,12,24));
 assert.ok(design,'OpenCode produced no valid full workspace design');
 const beforeSha256=createHash('sha256').update(old).digest('hex');
 writeFileSync(outputPath,JSON.stringify({engine:'opencode',task:'professional-workspace',run:env.GITHUB_RUN_ID,baseSha:context.baseSha,beforeSha256,design,checks:['exact-schema','bounded-design-values','zero-price-route'],published:false},null,2));
 console.log('BADP_VERIFIED_WORKSPACE_DESIGN '+JSON.stringify({engine:'opencode',baseSha:context.baseSha,beforeSha256,design}));
 console.log('Native BADP portal: OpenCode generated full workspace design, review artifact created. No deployment.');
}finally{active=false;await broker.close();rmSync(dir,{recursive:true,force:true});}
