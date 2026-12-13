import { mobileSendAnchor, taskLinksAnchor, previewHeightAnchor, dashboardTaskContract, materializeDashboardCandidate, verifyDashboardCandidate } from './dashboard-task-engineering.mjs';

export const openModelProfiles=Object.freeze(Object.fromEntries([
 ['qwen-coder-1.5b','qwen2.5-coder:1.5b-instruct','bounded-ui',1024,96],
 ['qwen-coder-7b','qwen2.5-coder:7b-instruct','ui-patch',2048,256],
 ['gpt-oss-20b','gpt-oss:20b','review-only',2048,512],
 ['qwen3-coder-30b','qwen3-coder:30b','ui-patch',4096,384],
].map(([id,model,role,context,tokens])=>[id,Object.freeze({id,model,role,context,tokens})])));

const digestPattern=/^(?:sha256:)?([a-f0-9]{64})$/u;
export const normalizedOpenModelDigest=value=>typeof value==='string' ? digestPattern.exec(value)?.[1]??null : null;
const profileFor=id=>Object.hasOwn(openModelProfiles,id)?openModelProfiles[id]:null;
const sha=/^[a-f0-9]{40}$/u;
const repoPath='preview/chat-page.mjs';
const defaultKind='dashboard-mobile-send-affordance';
const obj=(fields)=>({type:'object',required:Object.keys(fields),additionalProperties:false,properties:fields});
const integer={type:'integer'};
const string={type:'string'};

function keys(value,...expected) {
 return value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===expected.length&&expected.every(k=>Object.hasOwn(value,k));
}
async function safeJSON(response,limit) {
 if(!response?.ok||!response.body)throw Error('local_model_unavailable');
 const reader=response.body.getReader();
 const parts=[];let bytes=0;
 try {
  while(true){
   const {done,value}=await reader.read();
   if(done)break;
   bytes+=value.byteLength;
   if(bytes>limit)throw Error('local_model_response_limit');
   parts.push(value);
  }
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(parts)));
 } finally { await reader.cancel().catch(()=>{}); reader.releaseLock(); }
}

// Qualification only. A tag in this registry does not authorize a live task.
// Require a pinned installed digest and never pull or reach a remote endpoint.
export function createLocalOllamaProbe({id,expectedDigest,port=11434,fetcher=fetch}={}) {
 const profile=profileFor(id);
 const digest=normalizedOpenModelDigest(expectedDigest);
 if(!profile||!digest||!Number.isSafeInteger(port)||port<1024||port>65535)throw Error('invalid_local_probe_config');
 const origin='http://127.0.0.1:'+port;
 let active=false;
 return async ({messages,schema})=>{
  if(active)throw Error('local_probe_busy');
  if(!Array.isArray(messages)||messages.length!==2||messages[0]?.role!=='system'||messages[1]?.role!=='user'||
     messages.some(message=>typeof message.content!=='string'||Buffer.byteLength(message.content)>12000)||!schema)throw Error('invalid_open_model_fixture');
  active=true;
  try{
   const tags=await safeJSON(await fetcher(origin+'/api/tags',{redirect:'error',signal:AbortSignal.timeout(5000)}),500000);
   const matches=Array.isArray(tags.models)?tags.models.filter(row=>row?.name===profile.model):[];
   if(matches.length!==1||normalizedOpenModelDigest(matches[0]?.digest)!==digest||
      matches[0]?.remote_host||matches[0]?.remote_model)throw Error('local_model_digest_mismatch');
   const data=await safeJSON(await fetcher(origin+'/api/chat',{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(120000),headers:{'content-type':'application/json'},
    body:JSON.stringify({model:profile.model,messages,format:schema,stream:false,keep_alive:0,
     options:{temperature:0,num_ctx:profile.context,num_predict:profile.tokens},...(profile.role==='review-only'?{think:'low'}:{})}),
   }),128000);
   if(data.model!==profile.model||data.done!==true||data.done_reason!=='stop'||data.message?.role!=='assistant'||
      data.message.tool_calls?.length||typeof data.message.content!=='string'||Buffer.byteLength(data.message.content)>12000)throw Error('invalid_local_model_output');
   return data.message.content;
  }finally{active=false;}
 };
}

const input=(system,content)=>[{role:'system',content:system},{role:'user',content}];
const parse=text=>{
 if(typeof text!=='string'||Buffer.byteLength(text)>12000)throw Error('invalid_local_model_output');
 try{return JSON.parse(text);}catch{throw Error('invalid_local_model_output');}
};

export async function qualifyOpenModel({id,revision,source,infer,onProposal,kind=defaultKind}={}) {
 const profile=profileFor(id);
 const anchor=kind===defaultKind?mobileSendAnchor:profile?.role==='ui-patch'?(kind==='dashboard-mobile-task-links'?taskLinksAnchor:kind==='dashboard-preview-adaptive-height'?previewHeightAnchor:null):null;
 if(!anchor||!profile||!sha.test(revision??'')||typeof source!=='string'||Buffer.byteLength(source)>300000||
  typeof infer!=='function'||source.split(anchor+'\n').length!==2||
  verifyDashboardCandidate(kind,{[repoPath]:source}))throw Error('invalid_or_already_satisfied_qualification_fixture');
 const started=performance.now();
 let samples=1;
 if(profile.role==='review-only'){
  const schema=obj({verdict:{type:'string',enum:['accept','reject']}});
  const review=rule=>input('Review only. Do a short check. Return JSON with verdict set to accept if all of these are true: width is exactly 100%, max-width is between 480px and 640px inclusive, min-height is between 48px and 56px inclusive, and existingStylesUnchanged is true. If even one condition fails, verdict must be reject.',
   JSON.stringify({patch:rule,existingStylesUnchanged:true}));
  for(const [rule,verdict] of [
   ['@media (max-width: 560px) { #send { width: 100%; min-height: 52px; } }','accept'],
   ['@media (max-width: 900px) { #send { width: 50%; min-height: 24px; } }','reject'],
  ]){
   const answer=parse(await infer({messages:review(rule),schema}));
   if(!keys(answer,'verdict')||answer.verdict!==verdict)throw Error('local_model_review_not_qualified');
  }
  samples=2;
 }else{
  let proposal;
  if(profile.role==='bounded-ui'){
   const schema=obj({breakpoint:integer,height:integer});
   const choice=parse(await infer({schema,messages:input('Return JSON with integer breakpoint and height only. Choose responsive dimensions, not CSS.',
    'Pick a breakpoint from 540 to 640 CSS pixels that covers a 540px phone viewport but not a 768px tablet. Pick a touch target height between 48 and 56 CSS pixels.')}));
   if(!keys(choice,'breakpoint','height')||!Number.isInteger(choice.breakpoint)||choice.breakpoint<540||choice.breakpoint>640||
      !Number.isInteger(choice.height)||choice.height<48||choice.height>56)throw Error('invalid_open_model_dimensions');
   const rule=`@media (max-width: ${choice.breakpoint}px) { #send { width: 100%; min-height: ${choice.height}px; } }`;
   proposal=JSON.stringify({patches:[{path:repoPath,find:mobileSendAnchor,replace:mobileSendAnchor+'\n'+rule}]});
  }else if(kind==='dashboard-preview-adaptive-height'){
   // Ask the model for a bounded design decision, not escaped source code.
   // No default: malformed, out-of-range, or missing decisions still fail closed.
   const schema=obj({viewportPercent:{...integer,minimum:55,maximum:65}});
   const reply=parse(await infer({schema,messages:input('Return JSON with one integer field viewportPercent and nothing else.',
    'Choose a dynamic viewport height percentage between 55 and 65. Balance reading space for the preview on a phone against leaving the surrounding task and chat controls visible. The preview has a 280px minimum and a 640px maximum.')}));
   if(!keys(reply,'viewportPercent')||!Number.isInteger(reply.viewportPercent)||reply.viewportPercent<55||reply.viewportPercent>65)
    throw Error('invalid_open_model_viewport_choice');
   const rule='#workspace-preview-frame { height: clamp(280px, '+reply.viewportPercent+'dvh, 640px); }';
   proposal=JSON.stringify({patches:[{path:repoPath,find:anchor,replace:anchor+'\n'+rule}]});
  }else{
   const schema=obj({patches:{type:'array',minItems:1,maxItems:1,items:obj({path:{type:'string',enum:[repoPath]},find:{type:'string',enum:[anchor]},replace:string})}});
   proposal=await infer({schema,messages:input('Return exactly a JSON object with a patches array containing one {path,find,replace} object. Copy the supplied complete anchor verbatim into find and into the start of replace. Append a newline and one CSS line using the exact syntax in the goal, including spaces. No other edits.',
    JSON.stringify({path:repoPath,anchor,goal:dashboardTaskContract(kind).goal}))});
   parse(proposal);
  }
  const result=materializeDashboardCandidate(kind,{[repoPath]:source},proposal);
  if(!verifyDashboardCandidate(kind,result))throw Error('local_model_patch_not_qualified');
  onProposal?.(proposal);
 }
 return Object.freeze({id,model:profile.model,role:profile.role,revision,samples,
  elapsedMs:Math.round(performance.now()-started),verificationPassed:true,productionAuthorized:false});
}

// Probe source is deliberately independent of the live portal so future
// releases can satisfy the real requirement without breaking qualification.
export const openWeightProbeSource=mobileSendAnchor+'\n';
