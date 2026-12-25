import {teamFeedback,freeRoutes} from '../src/free-route-rotation.mjs';
import {claimResearchShadowDetailed,finishResearchShadow,shadowFailureOutcome,createResearchHandoff,qaFailureOutcome,reviewRejectCategories,reviewOutcome} from './research-shadow-intake.mjs';
import {sha256} from '../src/test-first-verifier.mjs';
import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {discoverRepository} from '../src/repository-discovery.mjs';
import {discoverDashboardOpportunities} from '../src/dashboard-opportunity-discovery.mjs';
import {isImplementationPath} from '../src/test-first-verifier.mjs';
import {freeTierFraction,freeModelCaps,spentRatio} from '../src/free-model-budget.mjs';
import {lanePlan,laneAdmitted} from '../src/radical-publish.mjs';
import {isSubstantiveCandidate,INSUBSTANTIAL_REASON} from '../src/substance-gate.mjs';
import {groqFreePlanVerified} from '../src/provider-readiness.mjs';
import {createFreeAgentInfer} from '../src/free-agent-transport.mjs';
import {proposeCandidate,preflightPrepared,implementPrepared,verifyProposal,selfCheckCandidate,reviewProposal,shadowImplementationRoutes} from '../src/free-agent-pipeline.mjs';
import {roleActivation,roleAgent,selectSquad,qualifyWave,activationSummary} from '../src/role-activation.mjs';
import {createActivityRecorder} from '../src/agent-activity.mjs';
import {cachedStatement,d1DeferReason} from '../src/d1-read-economy.mjs';

import {admissions} from "./roster.mjs";
const qualifiedRoles=admissions();

// Shadow run of the free agent team. propose and review use free model routes
// with per-model D1 admission; verify runs offline without any credentials.
// No mode opens a PR, merges, deploys or writes engineering tasks.
const [mode,out,...inputs]=process.argv.slice(2);
assert.ok(['propose','preflight','implement','verify','review','qualify','probe'].includes(mode)&&out,'usage: free-agent-shadow.mjs propose|verify|review|qualify|probe <out> [inputs]');
if(["propose","implement","review"].includes(mode)&&!["company-director","product-owner"].every(id=>qualifiedRoles.includes(id)))throw Error("required role withdrawn");
const git=args=>execFileSync('git',args,{encoding:'utf8',maxBuffer:4*1024*1024,timeout:10000});
const base=process.env.BADP_BASE_SHA??git(['rev-parse','HEAD']).trim();
const save=value=>writeFileSync(out,JSON.stringify(value,null,1)+'\n',{flag:'wx'});
const load=path=>JSON.parse(readFileSync(path,'utf8'));
// Isolated self-check runner: candidate code runs in a fresh network
// namespace (loopback only), privileges dropped, empty environment — the
// same isolation as the credential-free verify job. Model keys and the D1
// token exist only in this parent process and are never inherited.
export function isolatedRunTests(dir,files=[]){
 const node=process.execPath;
 const inner='ip link set dev lo up && exec "$@"';
 const result=spawnSync('sudo',['unshare','--net','--','/bin/sh','-c',inner,'sh',
  'setpriv','--reuid='+process.getuid(),'--regid='+process.getgid(),'--clear-groups','--no-new-privs','--bounding-set=-all',
  'env','-i','PATH=/usr/local/bin:/usr/bin:/bin','HOME='+dir,'NODE_ENV=test',
  node,'--test','--test-reporter=tap',...files],
  {cwd:dir,encoding:'utf8',timeout:60000,maxBuffer:2*1024*1024,env:{PATH:'/usr/local/bin:/usr/bin:/bin'}});
 const output=String((result.stdout??'')+(result.stderr??''));
 const failures=Number(output.match(/^# fail (\d+)\s*$/m)?.[1]);
 const assertionFailures=(output.match(/^\s+code: 'ERR_ASSERTION'\s*$/gm)??[]).length;
 return {passed:result.status===0&&!result.error,
  assertionFailure:result.status===1&&!result.error&&failures>0&&assertionFailures===failures,
  output:output.slice(-4000),
  diagnostics:{exitCode:Number.isInteger(result.status)?result.status:null,
   processError:result.error?String(result.error.code??'other'):'none',
   failedTests:output.split('\n').filter(line=>/^not ok \d+ - /.test(line)).slice(0,20).map(line=>line.slice(0,180)),
   reportedFailures:Number.isFinite(failures)?failures:null}};
}

const researchSources=Object.freeze([
 ['wcag-target-size','https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html'],
 ['wcag-focus-visible','https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html'],
 ['mdn-reduced-motion','https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion'],
]);
// Owner idea-research assignment (feature13): real public demand signals,
// fetched free with no key, only when a lane claims an idea-research task —
// other lanes keep sources=[] and spend no extra researcher call.
const marketSources=Object.freeze([
 ['hn-show-demand','https://hn.algolia.com/api/v1/search?tags=show_hn&hitsPerPage=8'],
 ['github-arabic-demand','https://api.github.com/search/repositories?q=arabic+stars:%3E100&sort=updated&per_page=5'],
 ['github-saas-tools-demand','https://api.github.com/search/repositories?q=topic:saas+stars:%3E1000&sort=updated&per_page=5'],
 ['github-games-demand','https://api.github.com/search/repositories?q=topic:game+stars:%3E1000&sort=updated&per_page=5'],
]);
async function fetchSources(list=researchSources){
 const out=[];
 for(const [id,url] of list){
  try{
   const r=await fetch(url,{redirect:'follow',signal:AbortSignal.timeout(9000)});
   if(!r.ok)continue;
   const html=(await r.text()).slice(0,600000);
   const main=html.indexOf('<main')>=0?html.slice(html.indexOf('<main')):html;
   const text=main.replace(/<script\b[^>]*>[\s\S]*?<\/script[^>]*>|<style\b[^>]*>[\s\S]*?<\/style[^>]*>/giu,' ').replace(/<[^>]+>/gu,' ').replace(/&[a-z#0-9]+;/giu,' ').replace(/\s+/gu,' ').trim();
   if(text.length>200)out.push({id,url,excerpt:text.slice(0,1500)});
  }catch{/* unavailable sources are omitted, never substituted */}
 }
 return out;
}

async function d1Infer(){
 const cf=process.env.CF_TOKEN;
 assert.ok(cf,'missing Cloudflare token for durable admission');
 const statement=async(sql,...params)=>{
  const r=await fetch('https://api.cloudflare.com/client/v4/accounts/bae249433042911808956a8d6f145ba2/d1/database/c52bcd53-f510-4340-9a96-30eef4127345/query',
   {method:'POST',redirect:'error',signal:AbortSignal.timeout(12000),headers:{Authorization:'Bearer '+cf,'Content-Type':'application/json'},body:JSON.stringify({sql,params})});
  if(!r.ok)throw Error('d1_'+r.status);
  const data=await r.json();
  assert.ok(data.success&&data.result[0]?.success);
  return data.result[0];
 };
 // Reference data (roles/control/budget) cached 10 min per lane process:
 // guardedInfer re-checks it per model call and 12 lanes run in parallel.
 const cached=cachedStatement(statement,{ttlMs:600000});
 const db={prepare:sql=>({bind:(...params)=>({run:()=>cached(sql,...params)})})};
 const usage=[];
 const infer=createFreeAgentInfer({db,feedback:teamFeedback(statement,process.env.GITHUB_RUN_ID),groqApiKey:process.env.GROQ_API_KEY,groqFreeVerified:groqFreePlanVerified(process.env.BADP_GROQ_FREE_VERIFIED),
  openrouterApiKey:process.env.OPENROUTER_API_KEY,cerebrasApiKey:process.env.CEREBRAS_API_KEY,sambanovaApiKey:process.env.SAMBANOVA_API_KEY,workersAiToken:process.env.CLOUDFLARE_WORKERS_AI_TOKEN,zaiApiKey:process.env.ZAI_API_KEY,llm7ApiKey:process.env.LLM7_API_KEY,deepinfraApiKey:process.env.DEEPINFRA_API_KEY,cohereApiKey:process.env.COHERE_API_KEY,nvidiaApiKey:process.env.NVIDIA_API_KEY,geminiApiKey:process.env.GEMINI_API_KEY,fraction:freeTierFraction(process.env.BADP_FREE_TIER_FRACTION),
  localPort:process.env.BADP_LOCAL_MODEL_PORT?Number(process.env.BADP_LOCAL_MODEL_PORT):null,
  onUsage:u=>usage.push({agent:u.agent,route:u.route,prompt:u.usage?.prompt_tokens??null,completion:u.usage?.completion_tokens??null,cost:u.usage?.cost??null})});
 // The virtual office reads these records; writing them never affects the run.
 const activity=createActivityRecorder({db,runId:process.env.GITHUB_RUN_ID??null,onError:()=>{}});
 return {infer,usage,activity,statement:cached};
}

if(mode==='propose'){
 // RADICAL capacity fit (team #177 publish 0): the workflow still fans out all
 // 12 lanes, so collectively they drain the daily free caps before review — the
 // last stage — even with the per-admission reserve (free_capacity_exhausted,
 // publish 0). Only today's planned lanes (MAX_PUBLISH_LANES, day-rotated) spend
 // budget; the rest stand down here, at the first spending stage, before any
 // model call or D1 read. Every later job gates on propose ready=true, so this
 // stops the whole chain cheaply. spentRatio=0 keeps the gate free of a D1 read;
 // in-lane admission still shrinks spend as the day is used.
 if(!laneAdmitted(process.env.BADP_RESEARCH_LANE,0)){
  save({status:'stopped',reason:'not_in_lane_plan',detail:lanePlan(0).lanes.join(','),usage:[]});
 }else{
 const paths=git(['ls-tree','-r','--name-only','-z',base]).split('\0').filter(Boolean);
 const read=path=>git(['show',base+':'+path]);
 const editableFiles=paths.filter(isImplementationPath).filter(p=>Buffer.byteLength(read(p))<=60000);
 const report=discoverRepository({base,paths,read});
 const opportunities=[
  ...discoverDashboardOpportunities({base,read}).map(o=>({title:o.title,requirement:o.requirement})),
  ...report.findings.filter(f=>isImplementationPath(f.path)).map(f=>({title:f.evidence,path:f.path})),
 ].slice(0,5);
 const {infer:raw,usage,activity,statement}=await d1Infer();
 const infer=activity.wrapInfer(raw,{usage});
 // Capacity pacing with real spend (2026-12-21): the lane gate above used
 // spentRatio=0, so 3 lanes always ran even with the day nearly spent and
 // review starved. One cached D1 read for admitted lanes only; the planned
 // window only shrinks as spend rises. A read failure keeps prior behaviour
 // (pause/quota gates below stay fail-closed); unverified spend stands down.
 let spent=null;
 try{
  const budget=await statement('SELECT provider,model,requests,tokens FROM ai_model_daily_budget WHERE day=CAST(unixepoch()/86400 AS INTEGER)');
  spent=spentRatio(budget.results,freeModelCaps(freeTierFraction(process.env.BADP_FREE_TIER_FRACTION)));
 }catch{spent=0;}
 if(!laneAdmitted(process.env.BADP_RESEARCH_LANE,spent)){
  save({status:'stopped',reason:'capacity_pacing',detail:'spentRatio='+(spent===null?'unverified':spent.toFixed(3))+' lanes='+lanePlan(spent).lanes.join(','),usage});
 }else{
 const automated=process.env.BADP_RESEARCH_SHADOW==='true';
 let claim=null;
 try{
  const configured=freeRoutes.filter(r=>({
   cerebras:Boolean(process.env.CEREBRAS_API_KEY?.trim()),
   sambanova:Boolean(process.env.SAMBANOVA_API_KEY?.trim()),
   groq:Boolean(process.env.GROQ_API_KEY?.trim())&&groqFreePlanVerified(process.env.BADP_GROQ_FREE_VERIFIED),
   'workers-ai':Boolean(process.env.CLOUDFLARE_WORKERS_AI_TOKEN?.trim()),
   'openrouter-free':Boolean(process.env.OPENROUTER_API_KEY?.trim()),
   zai:Boolean(process.env.ZAI_API_KEY?.trim()),
   deepinfra:Boolean(process.env.DEEPINFRA_API_KEY?.trim()),
   cohere:Boolean(process.env.COHERE_API_KEY?.trim()),
   nvidia:Boolean(process.env.NVIDIA_API_KEY?.trim()),
   ovh:true,llm7:true,pollinations:true,
   gemini:false,
   local:Boolean(process.env.BADP_LOCAL_MODEL_PORT)
  })[r.provider]).map(r=>r.id);
  const implementationRoutes=shadowImplementationRoutes(configured);
  if(automated&&!implementationRoutes.length)throw Error('independent_reviewer_unavailable');
  let claimReason=null;
  if(automated)({claim,reason:claimReason}=await claimResearchShadowDetailed(statement,{base,run:process.env.GITHUB_RUN_ID,availablePaths:editableFiles,qualified:qualifiedRoles,lane:process.env.BADP_RESEARCH_LANE,readSource:read,
   // Rebase ancestor research only across a proven ancestor with a real diff;
   // anything else (force-push, shallow checkout) returns null and is skipped.
   pathsChangedSince:async sourceBase=>{
    try{git(['merge-base','--is-ancestor',sourceBase,base]);}
    catch{return null;}
    return git(['diff','--name-only','-z',sourceBase,base]).split('\0').filter(Boolean);
   }}));
  if(automated&&!claim){
   // Leave a visible office record: an idle lane checked and found nothing
   // eligible, with the reason, instead of exiting silently.
   await activity.note({role:'company-director',phase:'plan',state:'done',summary:'no_eligible_research_gap:'+(claimReason??'unknown')});
   save({status:'stopped',reason:'no_eligible_research_gap',detail:claimReason,usage});
  }
  else{
   if(claim)activity.setTask(claim.gap);
   const sources=automated?(claim?.gap?.startsWith('production-feature13-idea-research')?await fetchSources(marketSources):[]):await fetchSources();
   const guardedInfer=claim?async request=>{
    const control=await statement('SELECT paused FROM engineering_control WHERE id=1');
    if(control.results[0]?.paused!==0)throw Error('emergency_stop');
    const active=await statement('SELECT role_id FROM agent_roles WHERE qualified=1');
    if(!claim.qualified.includes(request.agent.role)||!active.results.some(r=>r.role_id===request.agent.role))throw Error('role_withdrawn');
    return roleActivation.find(r=>r.id===request.agent.role)?.output==='patch'?
     infer({...request,allowedRouteIds:implementationRoutes}):infer(request);
   }:infer;
   const proposal=await proposeCandidate({base,editableFiles:claim?claim.plan.allowedPaths:editableFiles,readFile:read,sources,opportunities,infer:guardedInfer,
    fixedPlan:claim?.plan??null,repairFeedback:claim?.repairFeedback??null,prepareOnly:process.env.BADP_PREPARE_ONLY==='true',squad:contract=>selectSquad(contract,claim?.qualified??qualifiedRoles),agentFor:roleAgent});
   save({status:proposal.mode==='shadow-prepared'?'prepared':'proposed',proposal,usage,...(claim?{researchGap:claim.gap,repairFeedback:claim.repairFeedback??null}:{})});
  }
 }catch(error){
  if(claim)await finishResearchShadow(statement,{base,run:process.env.GITHUB_RUN_ID,gap:claim.gap,outcome:shadowFailureOutcome(error.message)});
  save({status:'stopped',reason:String(error.message).slice(0,120),usage});
 }
 }
 }
}else if(mode==='preflight'){
 assert.ok(!process.env.CF_TOKEN&&!process.env.GH_TOKEN&&!process.env.GROQ_API_KEY&&!process.env.CEREBRAS_API_KEY&&!process.env.SAMBANOVA_API_KEY&&!process.env.ZAI_API_KEY&&!process.env.LLM7_API_KEY&&!process.env.DEEPINFRA_API_KEY&&!process.env.COHERE_API_KEY&&!process.env.NVIDIA_API_KEY&&!process.env.GEMINI_API_KEY&&!process.env.OPENROUTER_API_KEY&&!process.env.CLOUDFLARE_WORKERS_AI_TOKEN,'preflight must have no credentials');
 const draft=load(inputs[0]);
 if(draft.status!=='prepared')save({status:'stopped',reason:'no_prepared_test'});
 else{
  try{const evidence=preflightPrepared({prepared:draft.proposal,base,repoDir:process.cwd()});save({status:evidence.ready?'ready':'stopped',reason:evidence.reason,evidence});}
  catch{save({status:'stopped',reason:'invalid_preflight'});}
 }
}else if(mode==='implement'){
 const draft=load(inputs[0]),gate=load(inputs[1]);
 const {infer:raw,usage,activity,statement}=await d1Infer();
 const run=process.env.GITHUB_RUN_ID,gap=draft.researchGap;
 try{
  if(draft.status!=='prepared'||typeof gap!=='string')throw Error('missing_prepared_claim');
  const claims=await statement("SELECT id FROM agent_activity WHERE role_id='company-director' AND phase='plan' AND route=? AND task=? AND run_id=? AND state='running' AND started_at>unixepoch()-5400",'shadow-'+base,gap,run);
  if(claims.results.length!==1)throw Error('shadow_claim_missing');
  if(gate.status!=='ready'){
   const outcome=['test_already_passes','invalid_red_test'].includes(gate.reason)?'retryable_qa_baseline':'held';
   await finishResearchShadow(statement,{base,run,gap,outcome});
   save({status:'stopped',reason:gate.reason??'preflight_not_ready',usage});
  }else{
   const configured=freeRoutes.filter(r=>({
    cerebras:Boolean(process.env.CEREBRAS_API_KEY?.trim()),
   sambanova:Boolean(process.env.SAMBANOVA_API_KEY?.trim()),
    groq:Boolean(process.env.GROQ_API_KEY?.trim())&&groqFreePlanVerified(process.env.BADP_GROQ_FREE_VERIFIED),
    'workers-ai':Boolean(process.env.CLOUDFLARE_WORKERS_AI_TOKEN?.trim()),
    'openrouter-free':Boolean(process.env.OPENROUTER_API_KEY?.trim()),
    zai:Boolean(process.env.ZAI_API_KEY?.trim()),
    deepinfra:Boolean(process.env.DEEPINFRA_API_KEY?.trim()),
    cohere:Boolean(process.env.COHERE_API_KEY?.trim()),
    nvidia:Boolean(process.env.NVIDIA_API_KEY?.trim()),
    ovh:true,llm7:true,pollinations:true,
    gemini:false,
   local:Boolean(process.env.BADP_LOCAL_MODEL_PORT)
   })[r.provider]).map(r=>r.id);
   const allowedRouteIds=shadowImplementationRoutes(configured);
   if(!allowedRouteIds.length)throw Error('independent_reviewer_unavailable');
   activity.setTask(gap);
   const infer=activity.wrapInfer(raw,{usage});
   const guarded=async request=>{
    if((await statement('SELECT paused FROM engineering_control WHERE id=1')).results[0]?.paused!==0)throw Error('emergency_stop');
    const active=await statement('SELECT role_id FROM agent_roles WHERE qualified=1');
    if(!qualifiedRoles.includes(request.agent.role)||!active.results.some(r=>r.role_id===request.agent.role))throw Error('role_withdrawn');
    return infer({...request,allowedRouteIds});
   };
   const active=await statement('SELECT role_id FROM agent_roles WHERE qualified=1');
   const qualified=qualifiedRoles.filter(id=>active.results.some(r=>r.role_id===id));
   const paths=git(['ls-tree','-r','--name-only','-z',base]).split('\0').filter(Boolean);
   const proposal=await implementPrepared({prepared:draft.proposal,preflight:gate.evidence,base,
    editableFiles:paths.filter(isImplementationPath).filter(p=>Buffer.byteLength(git(['show',base+':'+p]))<=60000),
    readFile:p=>git(['show',base+':'+p]),infer:guarded,squad:c=>selectSquad(c,qualified),agentFor:roleAgent,repairFeedback:draft.repairFeedback,
    selfCheck:({contract,test,patches})=>selfCheckCandidate({contract,test,patches,repoDir:process.cwd(),runTests:isolatedRunTests})});
   save({status:'proposed',proposal,usage:[...draft.usage,...usage],researchGap:gap});
  }
 }catch(error){
  if(gap)await finishResearchShadow(statement,{base,run,gap,outcome:shadowFailureOutcome(error.message)});
  save({status:'stopped',reason:String(error.message).slice(0,120),usage});
 }
}else if(mode==='probe'){
 // One tiny call through whichever cloud route the job gave a key to. The workflow
 // passes a single provider key, so the rotation can only use that route. It
 // records route, outcome and token counts, never the key.
 const {infer,usage}=await d1Infer();
 try{
  const reply=await infer({agent:{id:'route-probe',tier:'small'},messages:[{role:'system',content:'Return only a JSON object.'},{role:'user',content:'Return {"ok":true}.'}]});
  let parsed=null;try{parsed=JSON.parse(reply.content);}catch{}
  save({status:parsed?.ok===true?'ok':'unexpected_reply',route:reply.route,model:reply.model,usage});
 }catch(error){
  save({status:'failed',reason:String(error.cause?.message??error.message).slice(0,120),usage});
 }
}else if(mode==='qualify'){
 const wave=Number(inputs[0]);
 assert.ok([1,2,3,4].includes(wave),'wave must be 1-4');
 const {infer:raw,usage,activity}=await d1Infer();
 activity.setTask('Qualification, wave '+wave);
 const result=await qualifyWave(wave,{infer:activity.wrapInfer(raw,{phase:'qualify',usage})});
 await activity.recordQualification(result.results,qualifiedRoles);
 save({status:'qualified',summary:activationSummary(),...result,
  admitHint:'After review, record evidence in config/qualified-roles.json via PR.',usage});
}else if(mode==='verify'){
 assert.ok(!process.env.GROQ_API_KEY&&!process.env.OPENROUTER_API_KEY&&!process.env.CEREBRAS_API_KEY&&!process.env.SAMBANOVA_API_KEY&&!process.env.ZAI_API_KEY&&!process.env.LLM7_API_KEY&&!process.env.DEEPINFRA_API_KEY&&!process.env.COHERE_API_KEY&&!process.env.NVIDIA_API_KEY&&!process.env.GEMINI_API_KEY&&!process.env.CLOUDFLARE_WORKERS_AI_TOKEN&&!process.env.CF_TOKEN&&!process.env.GH_TOKEN,'verification must run without credentials');
 const proposed=load(inputs[0]);
 if(proposed.status!=='proposed')save({status:'skipped',reason:proposed.reason??'no proposal'});
 else{
  try{save({status:'verified',evidence:verifyProposal({proposal:proposed.proposal,repoDir:process.cwd(),base})});}
  catch(error){save({status:'stopped',reason:String(error.message).slice(0,120)});}
 }
}else{
 const proposed=load(inputs[0]);const verified=load(inputs[1]);
 if(proposed.status!=='proposed'||verified.status!=='verified'){
  if(proposed.status==='proposed'&&proposed.researchGap){
   const {statement}=await d1Infer();
   await finishResearchShadow(statement,{base,run:process.env.GITHUB_RUN_ID,gap:proposed.researchGap,outcome:'held'});
  }
  save({status:'skipped',proposal:proposed.status,verification:verified.status,reason:verified.reason??proposed.reason??null});
 }else{
  const {infer:raw,usage,activity,statement}=await d1Infer();
  const contract=proposed.proposal.contract;
  activity.setTask(contract.title??contract.id);
  const ok=verified.evidence?.accepted===true;
  for(const role of ['quality-lead','scope-reviewer'])await activity.note({role,phase:'verify',state:ok?'done':'failed',task:contract.title??contract.id,
   summary:ok?'Locked test failed on base, passed on the candidate, and the suite passed':'Independent verification did not accept the candidate'});
  try{
   const reviewInfer=activity.wrapInfer(raw,{phase:'review',usage});
   const guardedReview=proposed.researchGap?async request=>{
    if((await statement('SELECT paused FROM engineering_control WHERE id=1')).results[0]?.paused!==0)throw Error('emergency_stop');
    const active=await statement('SELECT role_id FROM agent_roles WHERE qualified=1');
    if(!qualifiedRoles.includes(request.agent.role)||!active.results.some(r=>r.role_id===request.agent.role))throw Error('role_withdrawn');
    return reviewInfer(request);
   }:reviewInfer;
   let review=await reviewProposal({proposal:proposed.proposal,evidence:verified.evidence,infer:guardedReview,requireIndependent:Boolean(proposed.researchGap)});
   // Substance gate: a candidate may pass the locked test by carrying only the
   // base-absent marker. That is a no-op; never publish it. An approved but
   // insubstantial candidate becomes an ordinary reject so the existing retry
   // path carries real-implementation feedback to the next attempt. No gate is
   // weakened — this only refuses no-ops.
   if(review.verdict==='approve'&&!isSubstantiveCandidate(proposed.proposal.patches))
    review={...review,verdict:'reject',reasons:[...(review.reasons??[]),INSUBSTANTIAL_REASON]};
   await activity.note({role:'company-director',phase:'review',state:'done',task:contract.title??contract.id,summary:(review.verdict==='approve'?'Approved in shadow: ':'Held: ')+(review.reasons??[]).join('; ')});
   const handoff=proposed.researchGap?createResearchHandoff({base,run:process.env.GITHUB_RUN_ID,gap:proposed.researchGap,proposal:proposed.proposal,evidence:verified.evidence,review,digest:sha256}):null;
   if(proposed.researchGap){
    const completed=await finishResearchShadow(statement,{base,run:process.env.GITHUB_RUN_ID,gap:proposed.researchGap,outcome:handoff?'handoff_ready':(reviewOutcome({evidence:verified.evidence,review})??qaFailureOutcome({proposal:proposed.proposal,evidence:verified.evidence,base,digest:sha256}))});
    if(!completed)throw Error('shadow_claim_missing');
   }
   save({status:'reviewed',contract:contract.id,evidence:verified.evidence,review,reviewCategories:review.verdict==='approve'?[]:reviewRejectCategories(review.reasons),handoff,usage:[...proposed.usage,...usage]});
  }
  catch(error){
   if(proposed.researchGap)await finishResearchShadow(statement,{base,run:process.env.GITHUB_RUN_ID,gap:proposed.researchGap,outcome:shadowFailureOutcome(error.message)});
   save({status:'stopped',reason:String(error.message).slice(0,120),usage});
  }
 }
}
const report=JSON.parse(readFileSync(out,'utf8'));
console.log('BADP_FREE_AGENT_SHADOW '+mode+' '+report.status);
console.log('BADP_FUNNEL '+JSON.stringify({lane:process.env.BADP_RESEARCH_LANE??null,stage:mode,status:report.status,reason:report.reason??report.detail??null,contract:report.contract??report.proposal?.contract?.id??null,accepted:report.evidence?.accepted??null,verdict:report.review?.verdict??null,handoff:report.handoff?.status??null}));
// Public, non-secret outcome in the job log so it can be audited without artifact access.
if(mode==='qualify')console.log('BADP_ROLE_QUALIFICATION '+JSON.stringify({wave:report.wave,planned:report.planned,qualified:report.qualified,modelRequests:report.modelRequests,
 results:report.results.map(r=>({role:r.role,execution:r.execution,passed:r.passed,error:r.error??null,routes:r.routes??[]})),usage:report.usage}));
if(mode==='review')console.log('BADP_SHADOW_REVIEW '+JSON.stringify({status:report.status,contract:report.contract??null,verdict:report.review?.verdict??null,handoff:report.handoff?.status??null,reasons:report.review?.reasons??report.reason??null,usage:report.usage??[]}));
if(mode==='propose'||mode==='verify')console.log('BADP_SHADOW_'+mode.toUpperCase()+' '+JSON.stringify({status:report.status,reason:report.reason??null,contract:report.proposal?.contract?.id??report.evidence?.contract??null,accepted:report.evidence?.accepted??null,checks:report.evidence?Object.fromEntries(['baseFailed','candidatePassed','suitePassed','testUnchanged'].map(k=>[k,report.evidence[k]===true])):null,failedTests:report.evidence?.suiteDiagnostics?.failedTests??report.evidence?.targetedDiagnostics?.failedTests??null,stages:report.proposal?.stages??null}));





