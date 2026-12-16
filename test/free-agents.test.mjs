import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {DatabaseSync} from 'node:sqlite';
import {freeAgents,assertIndependentAgents,validatePlan,validateResearch,validateReview,excerptContext,parseAgentJSON} from '../src/free-agents.mjs';
import {proposeCandidate,verifyProposal,reviewProposal} from '../src/free-agent-pipeline.mjs';
import {createFreeAgentInfer} from '../src/free-agent-transport.mjs';
import {autonomyMetrics} from '../src/autonomy-metrics.mjs';

const base='b'.repeat(40);
const plan={id:'greeting-label',title:'Arabic greeting',objective:'Return an Arabic greeting for ar.',allowedPaths:['preview/greeting.mjs'],acceptance:['greet("ar") returns مرحبا','greet("en") still returns Hello','locked test passes with zero failures'],risk:'low',searchTerms:['Hello']};
const lockedTest={path:'test/agent-greeting-label.test.mjs',content:"import test from 'node:test';\nimport assert from 'node:assert/strict';\nimport {greet} from '../preview/greeting.mjs';\ntest('arabic',()=>assert.equal(greet('ar'),'مرحبا'));\n"};
const impl={patches:[{path:'preview/greeting.mjs',find:"return 'Hello';",replace:"return lang==='ar'?'مرحبا':'Hello';"}],rationale:'Branch on the language code.'};
const research={findings:[{sourceId:'wcag-target-size',claim:'Targets need at least 24 by 24 CSS pixels.'}],suggestion:'Enlarge small dashboard links.'};

function fixture(){
 const dir=mkdtempSync(join(tmpdir(),'badp-agents-'));
 writeFileSync(join(dir,'package.json'),'{"type":"module","scripts":{"test":"node --test"}}');
 mkdirSync(join(dir,'preview'));mkdirSync(join(dir,'test'));
 writeFileSync(join(dir,'preview/greeting.mjs'),"export function greet(lang){\n return 'Hello';\n}\n");
 return dir;
}
const scripted=replies=>{
 const calls=[];
 const infer=async({agent,messages,schema})=>{
  calls.push({agent:agent.id,messages,schema});
  const value=replies[agent.id];
  return {content:typeof value==='string'?value:JSON.stringify(value),provider:agent.route[0].provider,model:agent.route[0].model};
 };
 return {infer,calls};
};

test('five agents map to roster roles with independent author, tester and approver',()=>{
 assert.deepEqual(Object.keys(freeAgents),['researcher','planner','test-author','implementer','reviewer']);
 assert.equal(assertIndependentAgents(),true);
 for(const agent of Object.values(freeAgents)){
  assert.ok(agent.route.length>=1);
  assert.ok(agent.route.every(r=>['cerebras','groq','workers-ai','sambanova','zai','gemini','nvidia','deepinfra','cohere','ovh','llm7','pollinations','openrouter-free','local'].includes(r.provider)),'free routes only');
  assert.equal(agent.route.at(-1).provider,'local','local open-weight model is the last resort');
  assert.match(agent.system,/JSON/);
 }
 assert.equal(freeAgents.reviewer.role,'company-director');
});

test('agent outputs are validated against fixed contracts',()=>{
 assert.deepEqual(parseAgentJSON('```json\n{"a":1}\n```'),{a:1});
 assert.throws(()=>parseAgentJSON('not json'),/invalid_agent_output/);
 assert.throws(()=>validateResearch({...research,findings:[{sourceId:'invented',claim:'x'}]},['wcag-target-size']),/research_source_not_supplied/);
 assert.throws(()=>validatePlan({...plan,allowedPaths:['src/policy.mjs']},['preview/greeting.mjs']),/contract_path_not_permitted/);
 assert.throws(()=>validatePlan({...plan,allowedPaths:['preview/other.mjs']},['preview/greeting.mjs']),/plan_path_not_editable/);
 assert.throws(()=>validatePlan({...plan,risk:'high'},['preview/greeting.mjs']),/contract_not_low_risk/);
 assert.throws(()=>validatePlan({...plan,extra:true},['preview/greeting.mjs']),/invalid_plan/);
 assert.throws(()=>validateReview({verdict:'merge',reasons:['x']}),/invalid_review/);
 const excerpt=excerptContext({'preview/a.mjs':Array.from({length:200},(_,i)=>'line '+i).join('\n')},['line 100'],{radius:2});
 assert.match(excerpt,/line 98[\s\S]*line 102/);assert.doesNotMatch(excerpt,/line 150/);
});

test('shadow pipeline: research, plan, locked test, patch, offline verification and review',async()=>{
 const dir=fixture();
 try{
  const read=p=>readFileSync(join(dir,p),'utf8');
  const {infer,calls}=scripted({researcher:research,planner:plan,'test-author':lockedTest,implementer:impl,reviewer:{verdict:'approve',reasons:['Scoped and tested.']}});
  const proposal=await proposeCandidate({base,editableFiles:['preview/greeting.mjs'],readFile:read,infer,
   sources:[{id:'wcag-target-size',url:'https://www.w3.org/',excerpt:'Target size minimum'}],opportunities:[{title:'Localize greeting'}]});
  assert.deepEqual(calls.map(c=>c.agent),['researcher','planner','test-author','implementer']);
  assert.equal(proposal.published,false);
  assert.ok(calls.every(c=>Buffer.byteLength(JSON.stringify(c.messages))<16000),'each request fits the free per-request budget');
  const evidence=verifyProposal({proposal,repoDir:dir,base});
  assert.equal(evidence.accepted,true,JSON.stringify(evidence.output));
  const review=await reviewProposal({proposal,evidence,infer});
  assert.equal(review.verdict,'approve');assert.equal(review.eligibleForPublication,true);assert.equal(review.published,false);
  // Tampering with the proposal after verification breaks the provenance chain.
  await assert.rejects(()=>reviewProposal({proposal:{...proposal,patches:[]},evidence,infer}),/evidence_provenance_mismatch/);
  // A failed verification is never sent to the model for approval.
  const before=calls.length;
  const failed=await reviewProposal({proposal,evidence:{...evidence,accepted:false},infer});
  assert.equal(failed.verdict,'reject');assert.equal(calls.length,before);
  assert.throws(()=>verifyProposal({proposal,repoDir:dir,base:'c'.repeat(40)}),/proposal_provenance_mismatch/);
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('implementer cannot edit the locked test or leave the contract scope',async()=>{
 const dir=fixture();
 try{
  const read=p=>readFileSync(join(dir,p),'utf8');
  const sneaky={patches:[{path:'test/agent-greeting-label.test.mjs',find:'مرحبا',replace:'Hello'}],rationale:'x'};
  const {infer}=scripted({planner:plan,'test-author':lockedTest,implementer:sneaky});
  await assert.rejects(()=>proposeCandidate({base,editableFiles:['preview/greeting.mjs'],readFile:read,infer}),/implementation_path_not_permitted/);
  const hostileTest={...lockedTest,content:lockedTest.content+"import {execSync} from 'node:child_process';\n"};
  const second=scripted({planner:plan,'test-author':hostileTest,implementer:impl});
  await assert.rejects(()=>proposeCandidate({base,editableFiles:['preview/greeting.mjs'],readFile:read,infer:second.infer}),/locked_test/);
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('free routes: per-model admission, fallback only on quota, never a paid route',async()=>{
 const sql=new DatabaseSync(':memory:');
 sql.exec(readFileSync(new URL('../db/0021_free_model_budget.sql',import.meta.url),'utf8'));
 const db={prepare:q=>({bind:(...args)=>({run:()=>({meta:{changes:Number(sql.prepare(q).run(...args).changes)}})})})};
 const urls=[];
 const body=obj=>new Response(JSON.stringify(obj));
 const fetcher=async(url,init)=>{
  urls.push([url,JSON.parse(init.body).model]);
  if(url.includes('groq'))return new Response('{}',{status:429});
  return body({choices:[{finish_reason:'stop',message:{content:'{"ok":true}'}}],usage:{cost:0,prompt_tokens:10,completion_tokens:5}});
 };
 try{
  const usage=[];
  const infer=createFreeAgentInfer({db,groqApiKey:'gsk-test',groqFreeVerified:true,openrouterApiKey:'or-test',fetcher,onUsage:u=>usage.push(u)});
  const out=await infer({agent:freeAgents.planner,messages:[{role:'system',content:'s'},{role:'user',content:'u'}]});
  assert.deepEqual(out,{content:'{"ok":true}',provider:'openrouter-free',model:'openrouter/free',route:'openrouter-free'});
  assert.deepEqual(urls.map(u=>u[1]),['openai/gpt-oss-120b','openai/gpt-oss-20b','openrouter/free']);
  assert.equal(usage[0].agent,'planner');
  const unverified=createFreeAgentInfer({db,groqApiKey:'gsk-test',groqFreeVerified:false,fetcher});
  // Unverified Groq is never used; the always-available keyless emergency
  // routes answer instead, still with no paid path.
  const keyless=await unverified({agent:freeAgents.planner,messages:[{role:'system',content:'s'},{role:'user',content:'u'}]});
  assert.equal(keyless.route,'ovh-gpt-oss-120b');
  assert.equal(keyless.provider,'ovh');
 }finally{sql.close();}
});

test('autonomy metrics count only BADP-published PRs',()=>{
 const m=autonomyMetrics([
  {merged_at:'2026-12-13T00:00:00Z',user:{login:'bmk-badp-engineering[bot]'},head:{ref:'badp/engineering-1'}},
  {merged_at:'2026-12-01T00:00:00Z',user:{login:'github-actions[bot]'},head:{ref:'badp/engineering-2'}},
  {merged_at:'2026-12-13T00:00:00Z',user:{login:'bmkamel'},head:{ref:'badp/manual'}},
  {merged_at:'2026-12-12T00:00:00Z',user:{login:'bmkamel'},head:{ref:'dev/x'}},
  {merged_at:null,user:{login:'bmkamel'},head:{ref:'dev/y'}},
 ],{now:new Date('2026-12-14T00:00:00Z')});
 assert.deepEqual(m,{total:5,merged:4,autonomousMerged:2,autonomousSharePercent:50,lastSevenDays:{merged:3,autonomousMerged:1},humanAssistedMerged:2});
});




