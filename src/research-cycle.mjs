import {directorEvidenceKind,directorEvidencePath,directorEvidenceContract,directorEvidenceMissing} from './director-evidence-contract.mjs';
import {officeEvidencePath,officeEvidenceKind,officeEvidenceContract,officeEvidenceMissing} from './office-evidence-contract.mjs';
import {roadmap} from './benchmark-plan.mjs';
import {inspectBaseline,qualify} from './qualification-review.mjs';
import {createHash} from 'node:crypto';
import {controls} from './research-controls.mjs';
import {planAssignment,technicalMandate} from './director-assignment.mjs';
const hash=s=>createHash('sha256').update(s).digest('hex');
const sources={
 targets:'https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html',
 lovable:'https://docs.lovable.dev/llms.txt',
 github:'https://api.github.com/search/repositories?q=topic%3Aai-agents+archived%3Afalse+is%3Apublic+stars%3A%3E500&sort=updated&per_page=5',
 replit:'https://docs.replit.com/llms.txt',
 codex:'https://learn.chatgpt.com/docs/llms.txt',
 openhands:'https://docs.openhands.dev/llms.txt',
 opencode:'https://opencode.ai/docs/'
};
// Agent references are evidence only: normalize to reviewed topic names.
const agentTopics={
 sandbox:/\bsandbox(?:ing|ed|es)?\b/i,
 'multi-agent':/\bmulti[ -]agent\b|\bsubagents?\b/i,
 'code-review':/\bcode[ -]review\b/i,
 mcp:/\bMCP\b|\bModel Context Protocol\b/i,
 observability:/\bobservability\b|\btelemetry\b/i
};
const agentSources=new Set(['codex','openhands','opencode']);
export async function discoverSources(fetcher=fetch){
 return Promise.all(Object.entries(sources).map(async([name,url])=>{
  const ref={name,url,publisher:new URL(url).hostname,at:new Date().toISOString()};
  try{
   const r=await fetcher(url,{redirect:'error',signal:AbortSignal.timeout(10000),headers:{'User-Agent':'BADP-public-research'}});
   if(!r.ok)throw Error();
   let n=0;
   const parts=[];
   for await(const chunk of r.body){
    if((n+=chunk.length)>512000)throw Error();
    parts.push(chunk);
   }
   const raw=Buffer.concat(parts).toString();
   const result={...ref,digest:hash(raw),license:'reference only',published:r.headers.get('last-modified')??null};
   if(name==='github'){
    result.repositories=JSON.parse(raw).items.slice(0,5)
     .filter(x=>x.private===false&&!x.archived&&/^[\w.-]+\/[\w.-]+$/.test(x.full_name))
     .map(x=>({repo:x.full_name,url:'https://github.com/'+x.full_name,updated:/^\d{4}-\d\d-\d\dT/.test(x.updated_at)?x.updated_at.slice(0,20):null,license:/^[\w.-]{1,32}$/.test(x.license?.spdx_id??'')?x.license.spdx_id:'unknown',
      topics:['sandbox','observability','code-review','multi-agent','mcp'].filter(t=>x.topics?.includes(t))}));
   }else if(name==='targets')result.enhanced=/44 by 44 CSS pixels/i.test(stripHtmlToText(raw).replace(/\s+/g,' '));
   else if(agentSources.has(name)){
    const plain=stripHtmlToText(raw);
    result.features=Object.entries(agentTopics).filter(([,pattern])=>pattern.test(plain)).map(([topic])=>topic);
   }else result.features=['version history','visual edits','browser testing','security scan','custom domains','design system'].filter(t=>raw.toLowerCase().includes(t));
   return result;
  }catch{return {...ref,unavailable:true};}
 }));
}

// Strip script/style blocks and remaining tags until stable: a single pass
// over "<<script>script>" would leave a reassembled "<script" behind.
export function stripHtmlToText(raw){
 let text=String(raw??''),previous;
 do{
  previous=text;
  text=text.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1[^>]*>/gi,' ').replace(/<[^>]+>/g,' ');
 }while(text!==previous);
 return text;
}

export function compare({sources,read,base,inventory}){
 const blueprint=read('docs/MASTER_BLUEPRINT.md');
 const path='preview/chat-page.mjs',ui=read(path);
 const evidence=[{path,sha256:hash(ui)}];
 const goals={blueprint:hash(blueprint),mobile:/mobile/i.test(blueprint),ui:hash(ui)};
 const opportunities=[...inventory];
 if(goals.mobile&&sources.some(s=>s.enhanced))for(const c of controls.filter(c=>c.missing(ui))){
  const design=['engineering-filter','workspace-link','evidence-summary','evidence-links'].includes(c.id);
  const references=sources.filter(s=>s.features?.includes('design system')).map(s=>s.name);
  if(design&&!references.length)continue;
  opportunities.push({origin:design?['targets',...references].join(', '):'targets',id:hash(JSON.stringify([base,c.requirement,[[path,hash(ui)]]])),base,
   requirement:c.requirement,title:c.id==='evidence-links'?'Improve touch access to inspection logs, discovery sources and generated results together':'Give '+c.id+' a minimum 44 CSS pixel touch height',priority:c.priority,
   evidence,allowedFiles:[path],acceptanceTest:c.kind,verifierAvailable:true,excludedReason:null,
   status:'review-required',executionAuthorized:false});
 }
 const gaps=new Map();
 for(const s of sources)for(const feature of [...(s.features??[]),...(s.repositories??[]).flatMap(r=>r.topics)]){
  const previous=gaps.get(feature);
  if(previous){if(!previous.origin.split(', ').includes(s.name))previous.origin+=', '+s.name;continue;}
  const baseline=inspectBaseline(feature,read);
  const target=roadmap.get(feature);
  gaps.set(feature,{requirement:'benchmark-'+feature,title:'Evaluate '+feature+' for mobile BADP',
   priority:target?.[0]??30,lead:target?.[1],acceptanceAr:target?.[3],acceptanceTest:target?.[2]??'Demonstrate one reproducible '+feature+' journey in English and Arabic against a negative fixture',
   evidence:[...evidence,...baseline.evidence],baseline:target?'partial_or_unverified':baseline.state,origin:s.name,verifierAvailable:false,excludedReason:'trusted_task_specific_verifier_missing'});
 }
 // Register a precise local gap only when the research sources actually identify
 // observability and the reviewed anchor is present on this revision.
 if(gaps.has('observability')){
  const office=read(officeEvidencePath);
  if(officeEvidenceMissing(office)){
   const requirement=officeEvidenceContract.requirement,sha256=hash(office);
   opportunities.push({requirement,title:'Link recorded QA and review runs in office assignments',priority:officeEvidenceContract.priority,
    origin:gaps.get('observability').origin,id:hash(JSON.stringify([base,requirement,[[officeEvidencePath,sha256]]])),base,
    evidence:[{path:officeEvidencePath,sha256}],allowedFiles:[officeEvidencePath],acceptanceTest:officeEvidenceKind,
    verifierAvailable:true,excludedReason:null,status:'review-required',executionAuthorized:false});
  }else{
   const route=read(directorEvidencePath);
   if(directorEvidenceMissing(route)){
    const requirement=directorEvidenceContract.requirement,sha256=hash(route);
    opportunities.push({requirement,title:'Read recorded director QA and release evidence in the office',priority:directorEvidenceContract.priority,
     origin:gaps.get('observability').origin,id:hash(JSON.stringify([base,requirement,[[directorEvidencePath,sha256]]])),base,
     evidence:[{path:directorEvidencePath,sha256}],allowedFiles:[directorEvidencePath],acceptanceTest:directorEvidenceKind,
     verifierAvailable:true,excludedReason:null,status:'review-required',executionAuthorized:false});
   }
  }
 }
 const findings=[...opportunities,...gaps.values()].map(o=>{
  const qualification=qualify(o,ui);
  if(qualification.status==='failed')return {...o,qualification,verifierAvailable:false,excludedReason:'negative_fixture_failed'};
  return {...o,qualification};
 });
 return {goals,opportunities:findings};
}

export function decisions({opportunities,charter,base,openKinds,technicalCapacity}){
 return opportunities.map(o=>{
  const plan=planAssignment({opportunities:[o],charter,base,openKinds:[],technicalCapacity});
  const contract=plan?technicalMandate(plan):null;
  const decision=o.baseline==='existing_baseline'?'reject_duplicate_baseline':!o.verifierAvailable?'qualification_required':!plan?'hold':openKinds.includes(plan.kind)?'deferred':'approved';
  return {gap:o.requirement,priority:o.priority,title:o.title,decision,contract,actor:contract?'product-owner':'solution-architect',
   owner:contract?'frontend-engineer':o.lead??'solution-architect',risk:contract?'low':'unclassified',
   acceptance:o.acceptanceTest,acceptanceAr:o.acceptanceAr,evidence:o.evidence,reason:o.excludedReason,
   benefit:o.requirement==='evidence-links-touch'?'Three link groups with measured 44px minimum heights':controls.some(c=>c.requirement===o.requirement)?'One more selector with 44px minimum height':'One verified capability against the documented baseline',
   origin:o.origin??(controls.some(c=>c.requirement===o.requirement)?'targets':'inventory'),
   qualification:o.qualification};
 });
}

// D1 rejects oversized bound values with HTTP 400. Director assign failed
// every run from 2026-12-24 19:30 UTC (api_POST_400 in persist) as findings
// grew with the catalog: sources excerpts, staffing and qualification detail
// pushed the single JSON parameter past the limit, and the throw killed the
// whole assign stage. Findings are evidence, not execution state, so bound
// them deterministically: long strings and long arrays are truncated, then
// bulky detail is dropped in stages until the payload fits. Decisions, gaps
// and qualification outcomes (read back by later cycles) are preserved.
export const FINDINGS_LIMIT=60000;
const slim=(value,depth=0)=>{
 if(typeof value==='string')return value.length>2000?value.slice(0,2000)+'…[truncated]':value;
 if(Array.isArray(value))return value.slice(0,80).map(v=>slim(v,depth+1));
 if(value&&typeof value==='object'){
  if(depth>8)return '[truncated]';
  return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,slim(v,depth+1)]));
 }
 return value;
};
export function boundedFindings({sources,goals,proposals}){
 let findings=slim({sources,goals,proposals});
 if(JSON.stringify(findings).length<=FINDINGS_LIMIT)return findings;
 findings={...findings,sources:(findings.sources??[]).map(s=>({id:s.id,url:s.url,unavailable:s.unavailable??null}))};
 if(JSON.stringify(findings).length<=FINDINGS_LIMIT)return findings;
 findings={...findings,proposals:(findings.proposals??[]).map(p=>({gap:p.gap,decision:p.decision,priority:p.priority,title:p.title,reason:p.reason??null,origin:p.origin??null}))};
 if(JSON.stringify(findings).length<=FINDINGS_LIMIT)return findings;
 const {qualificationWork,staffing,teamChecks,hrStaffing,...restGoals}=findings.goals??{};
 findings={...findings,goals:{...restGoals,qualificationWork:qualificationWork?{outcomes:qualificationWork.outcomes??[]}:undefined,
  staffing:staffing?{outcomes:(staffing.outcomes??[]).map(o=>({role:o.role,passed:o.passed}))}:undefined,teamChecks,hrStaffing}};
 if(JSON.stringify(findings).length<=FINDINGS_LIMIT)return findings;
 return {sources:findings.sources,goals:{qualificationWork:findings.goals.qualificationWork},proposals:findings.proposals,truncated:true};
}
// D1 write economy (2026-12-25): the director re-persists the same proposals
// every 10 minutes on an unchanged base; the conflict WHERE below makes an
// unchanged proposal a no-op instead of a row+index write. last_seen only
// orders the office list, so not refreshing it for identical evidence is safe.
export async function persist(query,{proposals,sources,goals,base,run}){
 await query(`INSERT INTO research_cycles(run_id,base_sha,outcome,findings) VALUES (?,?,'research-only',?)
 ON CONFLICT(run_id) DO NOTHING`,run,base,JSON.stringify(boundedFindings({sources,goals,proposals})));
 for(const p of proposals)await query(`INSERT INTO research_proposals(gap,base_sha,run_id,decision,evidence) VALUES (?,?,?,?,?)
 ON CONFLICT(gap) DO UPDATE SET last_seen=unixepoch(),base_sha=excluded.base_sha,run_id=excluded.run_id,
 decision=excluded.decision,evidence=excluded.evidence
 WHERE excluded.base_sha<>research_proposals.base_sha OR excluded.decision<>research_proposals.decision
 OR excluded.evidence<>research_proposals.evidence`,p.gap,base,run,p.decision,JSON.stringify(slim(p)).slice(0,FINDINGS_LIMIT));
}

// A passing fixture resolves only these acceptance criteria on this revision.
// It grants no contract and never credits the cycle with a delivery.
export function recordBrowserBaseline(proposals,{base,verified,run}){
 if(!/^[a-f0-9]{40}$/.test(base)||base!==verified||!/^\d+$/.test(run))return 0;
 let count=0;
 for(const p of proposals){
  if(!['benchmark-browser testing','benchmark-design system'].includes(p.gap)||
     p.decision!=='qualification_required'||p.contract||p.reason!=='trusted_task_specific_verifier_missing')continue;
  p.decision='verified_baseline';
  p.reason='offline_chromium_fixture';
  p.evidence.push({path:'scripts/browser-qa.mjs',base,run,views:['design','report'],
   languages:['ar','en'],widths:[360,1024],themes:['light','dark']});
  count++;
 }
 return count;
}
