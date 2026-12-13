import {createHash} from 'node:crypto';
import {hasAdaptivePreviewHeight,previewHeightAnchor} from './dashboard-task-engineering.mjs';

export const competitiveKind='dashboard-preview-adaptive-height';
const sources=Object.freeze([
 ['lovable-preview','https://docs.lovable.dev/features/preview-toolbar.md',null,'In-workspace preview workflows',/preview toolbar/i],
 ['bolt-diy','https://raw.githubusercontent.com/stackblitz-labs/bolt.diy/main/README.md','MIT','Integrated preview and workbench',/live preview/i],
 ['open-hands','https://raw.githubusercontent.com/OpenHands/OpenHands/main/README.md','MIT-core','Isolated coding-agent workflows',/OpenHands/i],
 ['open-code','https://raw.githubusercontent.com/anomalyco/opencode/dev/README.md','MIT','Separate planning and code changes',/coding agent/i],
 ['aider','https://raw.githubusercontent.com/Aider-AI/aider/main/README.md','Apache-2.0','Repository mapping and scoped Git edits',/map of your entire codebase|repo map/i],
 ['playwright','https://raw.githubusercontent.com/microsoft/playwright/main/README.md','Apache-2.0','Independent browser acceptance',/Chromium.*Firefox.*WebKit/i],
 ['mdn-viewport','https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/length',null,'Dynamic viewport sizing with fallback',/\bdvh\b/i],
 ['dyad','https://raw.githubusercontent.com/dyad-sh/dyad/main/README.md','Apache-2.0','Local-first app building and provider choice',/local, open-source AI app builder/i,'Public README only; Apache-2.0 scope excludes src/pro'],
 ['onlook','https://raw.githubusercontent.com/onlook-dev/onlook/main/README.md','Apache-2.0','Visual editing against running code and responsive frames',/live on a canvas|mobile, tablet, and desktop frames/i,'Public README only; source-code license does not cover all assets'],
 ['gpt-engineer-archive','https://raw.githubusercontent.com/AntonOsika/gpt-engineer/main/README.md','MIT','Historical natural-language app specification and iteration',/Specify software in natural language/i,'Archived precursor; historical reference only, not Lovable source'],
 ['open-lovable-example','https://raw.githubusercontent.com/firecrawl/open-lovable/main/README.md','MIT','Illustrative chat-to-React workflow and preview lifecycle',/Chat with AI to build React apps/i,'Independent example; no scraping or external service integrations'],
].map(([id,url,license,lesson,signal,limit])=>Object.freeze({id,url,license,lesson,signal,limit})));
const required=Object.freeze(['lovable-preview','bolt-diy','mdn-viewport']);
const sha=s=>typeof s==='string'&&/^[a-f0-9]{40}$/u.test(s);
const digest=s=>createHash('sha256').update(s).digest('hex');
const serial=s=>typeof s==='string'&&/^[1-9][0-9]{0,19}$/u.test(s);
const checksum=s=>typeof s==='string'&&/^[a-f0-9]{64}$/u.test(s);
const preflight=({base,run,attempt,source})=>{
 if(!sha(base)||!serial(run)||!serial(attempt)||typeof source!=='string'||Buffer.byteLength(source)>300000)
  throw Error('invalid_benchmark_scope');
};
async function observe(source,fetcher){
 const {id,url,license,lesson,signal,limit}=source;
 const evidence={id,url,license,lesson,status:'unavailable',...(limit?{limit,scope:'research-only'}:{})};
 try{
  const response=await fetcher(url,{redirect:'error',signal:AbortSignal.timeout(9000)});
  if(!response.ok||!response.body)return evidence;
  const reader=response.body.getReader();const chunks=[];let bytes=0;
  try{
   while(true){
    const {done,value}=await reader.read();if(done)break;
    bytes+=value.byteLength;if(bytes>950000)throw Error('benchmark_source_limit');
    chunks.push(value);
   }
  }finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
  const body=Buffer.concat(chunks);
  return {...evidence,status:signal.test(body.toString('utf8'))?'observed':'not-confirmed',digest:digest(body)};
 }catch{return evidence;}
}

export async function benchmarkProduct({fetcher=fetch,...context}={}){
 preflight(context);
 const {base,run,attempt,source}=context;
 const evidence=await Promise.all(sources.map(item=>observe(item,fetcher)));
 const capable=hasAdaptivePreviewHeight(source);
 const exactGap=!capable&&source.split(previewHeightAnchor+'\n').length===2;
 const documented=required.every(id=>evidence.some(e=>e.id===id&&e.status==='observed'));
 return {base,run,attempt,sourceDigest:digest(source),evidence,
  comparison:[
   {feature:'embedded-preview',status:source.includes('id="workspace-preview-frame"')?'implemented':'gap'},
   {feature:'preview-adaptive-height',status:capable?'implemented':exactGap?'gap':'not-verified'},
   {feature:'interactive-application-preview',status:'research-only',reason:'no independently approved implementation verifier'},
  ],
  proposedKind:exactGap&&documented?competitiveKind:null,policy:'trusted-contract-required',executionAuthorized:false};
}

export function validateCompetitiveProof(report,context){
 preflight(context);
 if(!report||report.base!==context.base||report.run!==context.run||report.attempt!==context.attempt||
  report.sourceDigest!==digest(context.source)||report.proposedKind!==competitiveKind||report.executionAuthorized!==false||
  report.policy!=='trusted-contract-required'||!Array.isArray(report.evidence)||report.evidence.length!==sources.length||
  hasAdaptivePreviewHeight(context.source)||context.source.split(previewHeightAnchor+'\n').length!==2)return false;
 return required.every(id=>{
  const fixed=sources.find(s=>s.id===id);
  const matches=report.evidence.filter(e=>e?.id===id);
  return matches.length===1&&matches[0].url===fixed.url&&matches[0].license===fixed.license&&
   matches[0].status==='observed'&&checksum(matches[0].digest);
 });
}
