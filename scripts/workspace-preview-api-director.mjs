// Independent workspace-preview director on a free API model. It replaces the
// local open-weight reviewer, which needs more memory than hosted runners
// reliably have. The reviewer never shares the implementing provider or model
// family; if none is available the job fails and the PR is held, unreviewed
// changes are never approved. The verdict is recorded as an artifact and log.
import {execFileSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import {quotaReviewPaths,reviewedTransform,reviewWorkspacePreview,implementerOf,independentReviewers,reviewerVerdict} from '../src/workspace-preview-release.mjs';
import {createCerebrasTransport} from '../src/cerebras-transport.mjs';
import {createGroqTransport} from '../src/groq-transport.mjs';
import {createWorkersAiTransport} from '../src/workers-ai-transport.mjs';
import {groqFreePlanVerified} from '../src/provider-readiness.mjs';

const env=process.env;
const revision=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8',timeout:5000}).trim();
if(env.GITHUB_REPOSITORY!=='bmkamel/bmk-badp'||env.GITHUB_EVENT_NAME!=='pull_request'||!/^[1-9][0-9]{0,9}$/u.test(env.REVIEW_PR??'')||revision!==env.REVIEW_HEAD||
 !env.RUNNER_TEMP||!/^[a-f0-9]{40}$/.test(env.REVIEW_BASE??''))throw Error('workspace_preview_director_identity_mismatch');
const git=args=>execFileSync('git',args,{encoding:'utf8',timeout:5000,maxBuffer:420000});
const base=env.REVIEW_BASE,head=revision;
// Diff from the merge base, so the reviewer judges only what this PR changes.
const from=git(['merge-base',base,head]).trim();
const changedPaths=git(['diff','--no-ext-diff','--name-only',from,head]).trim().split('\n');
const patch=git(['diff','--no-ext-diff','--binary',from,head]);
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
const implementer=implementerOf({author:env.REVIEW_AUTHOR,branch:env.REVIEW_BRANCH,body:env.REVIEW_BODY});
// Read every candidate byte from git objects, not the PR description or working tree.
// The trusted transform is defined by REVIEW_BASE, never the PR head.
const readQuotaSources=sha=>Object.fromEntries(quotaReviewPaths.map(path=>[path,git(['show',sha+':'+path])]));
const quotaSources=implementer===reviewedTransform&&from===base?{baseSources:readQuotaSources(base),headSources:readQuotaSources(head)}:{};
// One review is one request. BADP's D1 budget is not shared with this job, so
// each route gets a fixed allowance of one call here.
const admission=()=>{let n=0;return {reserve:async()=>({allowed:++n<=1})};};
const transports={
 cerebras:r=>env.CEREBRAS_API_KEY?createCerebrasTransport({apiKey:env.CEREBRAS_API_KEY,model:r.model,admission:admission()}):null,
 'workers-ai':r=>env.CLOUDFLARE_WORKERS_AI_TOKEN?createWorkersAiTransport({apiToken:env.CLOUDFLARE_WORKERS_AI_TOKEN,model:r.model,admission:admission()}):null,
 groq:r=>env.GROQ_API_KEY&&groqFreePlanVerified(env.BADP_GROQ_FREE_VERIFIED)?createGroqTransport({apiKey:env.GROQ_API_KEY,model:r.model,admission:admission(),freePlanVerified:true,publicSourceApproved:true}):null,
};
const tried=[];
for(const reviewer of independentReviewers(implementer)){
 const call=transports[reviewer.provider]?.(reviewer);
 if(!call){tried.push(reviewer.provider+':not_configured');continue;}
 // Only a route that could not answer moves on. Any answer is final: a reply
 // that is not exactly one verdict object (an optional reason allowed) holds the
 // PR, so a rejection can never be re-asked of another reviewer.
 let answered=false;
 const infer=async({messages})=>{
  const text=await call({messages,jsonOutput:true});
  answered=true;
  return reviewerVerdict(text);
 };
 try{
  const approval=await reviewWorkspacePreview({pullRequest:Number(env.REVIEW_PR),base,head,qaHead:env.REVIEW_QA_HEAD,run:env.GITHUB_RUN_ID,attempt:env.GITHUB_RUN_ATTEMPT,
   changedPaths,patch,snippets,infer,reviewer,implementer,...quotaSources});
  const record={...approval,tried};
  writeFileSync(env.RUNNER_TEMP+'/workspace-preview-approval.json',JSON.stringify(record),{flag:'wx'});
  console.log('BADP_WORKSPACE_PREVIEW_DIRECTOR '+JSON.stringify(record));
  process.exit(0);
 }catch(error){
  const code=String(error?.message??'unknown').slice(0,80);
  if(answered||/review_scope|not_independent|reviewer_required/u.test(code)){console.error('BADP_WORKSPACE_PREVIEW_DIRECTOR_HOLD '+JSON.stringify({reviewer,implementer,code,tried}));process.exit(1);}
  tried.push(reviewer.provider+':'+code);
 }
}
console.error('BADP_WORKSPACE_PREVIEW_DIRECTOR_HOLD '+JSON.stringify({implementer,code:'independent_reviewer_unavailable',tried}));
process.exit(1);
