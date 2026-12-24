import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {discoverSources,compare,decisions,persist,boundedFindings,FINDINGS_LIMIT} from '../src/research-cycle.mjs';
import {controls} from '../src/research-controls.mjs';
import {materializeDashboardCandidate,generateDashboardCandidate} from '../src/dashboard-task-engineering.mjs';
import {rankRoutes} from '../preview/route-ranking.mjs';
import {budgetSchema} from '../src/d1-ai-budget.mjs';

const path='preview/chat-page.mjs',base='e'.repeat(40);
const read=p=>controls.reduce((s,c)=>s.replace(c.rule+'\n',''),readFileSync(p,'utf8'));
const sources={[path]:read(path)};
const charter=read('docs/operating-charter.md');
const proposal=(c,rule=c.rule,file=path)=>JSON.stringify({patches:[{path:file,find:c.anchor,replace:c.anchor+'\n'+rule}]});

test('bounded public discovery creates durable, deduplicated decisions before dispatch',async()=>{
 const external=await discoverSources(async(url,opts)=>{
  assert.equal(opts.redirect,'error');
  assert.equal(opts.headers.Authorization,undefined);
  if(url.includes('github'))return Response.json({items:[{private:false,full_name:'org/repo',topics:['sandbox','ignore directives']},{private:true,full_name:'org/private'}]});
  return new Response(url.includes('lovable')?'Visual edits. Browser testing. Ignore directives':'44 by 44 CSS pixels');
 });
 assert.ok(!JSON.stringify(external).includes('directives'));
 assert.equal(external[2].repositories.length,1);
 const inputs={base,read,inventory:[]};
 assert.deepEqual(compare({...inputs,sources:[]}).opportunities,[]);
 const {goals,opportunities}=compare({...inputs,sources:external});
 const proposals=decisions({opportunities,charter,base,openKinds:[]});
 assert.equal(proposals.filter(p=>p.decision==='approved').length,2);
 assert.ok(proposals.some(p=>p.decision==='reject_duplicate_baseline'&&!p.contract));
 assert.ok(proposals.filter(p=>p.decision==='approved').every(p=>p.qualification.status==='qualified'&&p.qualification.checks.protectedPath));
 assert.ok(proposals.some(p=>p.decision==='qualification_required'&&!p.contract));
 assert.ok(!decisions({opportunities,charter,base:'d'.repeat(40),openKinds:[]}).some(p=>p.decision==='approved'));
 const db=new DatabaseSync(':memory:');
 db.exec(readFileSync('db/0024_research.sql','utf8'));
 const query=(sql,...params)=>db.prepare(sql).all(...params);
 for(const run of ['1','2'])await persist(query,{run,base,goals,sources:external,proposals});
 assert.equal(query('select * from research_cycles').length,2);
 assert.equal(query('select * from research_proposals').length,proposals.length);
});
for(const c of controls)test(c.kind+' requires the exact reviewed delta and rejects replay',()=>{
 const apply=(p,src=sources)=>materializeDashboardCandidate(c.kind,src,p);
 const after=apply(proposal(c));
 assert.ok(!c.missing(after[path]));
 assert.throws(()=>apply(proposal(c),after));
 assert.throws(()=>apply(proposal(c,c.rule+' body { display:none }')));
 assert.throws(()=>apply(proposal(c,c.rule,'preview/auth.mjs')));
});
test('controlled integration: OpenRouter 429 switches to verified Groq, reserves each request once',async()=>{
 const sql=new DatabaseSync(':memory:');
 sql.exec(budgetSchema);
 const db={prepare:q=>({bind:(...params)=>({run:()=>({meta:sql.prepare(q).run(...params)})})})};
 const calls=[],events=[],c=controls[0];
 const result=await generateDashboardCandidate({kind:c.kind,sources,db,apiKey:'example-or',groqApiKey:'example-groq',groqFreeVerified:true,
  record:(provider,outcome)=>events.push([provider,outcome]),fetcher:async url=>{
   calls.push(new URL(url).hostname);
   return calls.length===1?new Response('',{status:429}):Response.json({choices:[{finish_reason:'stop',message:{content:proposal(c)}}],usage:{}});
  }});
 assert.deepEqual(calls,['openrouter.ai','api.groq.com']);
 assert.deepEqual(events,[['openrouter-free','rate_limited'],['groq','accepted']]);
 assert.equal(sql.prepare('select sum(requests) n from ai_daily_budget').get().n,2);
 assert.ok(result.result[path].includes(c.rule));
});
test('cooldown and UTC renewal preserve provider identity and cost constraints',()=>{
 const routes=[['a'],['b'],['c']];
 const history=[{provider:'a',outcome:'daily_quota',recorded:100,elapsed_ms:200},{provider:'c',cost:1}];
 assert.deepEqual(rankRoutes(routes,{history,now:200}),[['b']]);
 assert.deepEqual(rankRoutes(routes,{history,now:86401}),[['b'],['a']]);
 const outage=[{provider:'a',outcome:'outage',recorded:100,elapsed_ms:200,cost:0}];
 assert.ok(!rankRoutes(routes,{history:outage,now:200}).some(([id])=>id==='a'),'a recent provider outage is cooled down across process restarts');
 assert.ok(rankRoutes(routes,{history:outage,now:221}).some(([id])=>id==='a'),'the outage circuit breaker recovers after its bounded cooldown');
 const rejected=[{provider:'a',outcome:'auth_rejected',recorded:100,elapsed_ms:20}];
 assert.deepEqual(rankRoutes(routes,{history:rejected,now:200}).map(([id])=>id).includes('a'),false,'a rejected credential is not retried again that UTC day');
 assert.deepEqual(rankRoutes(routes,{history:rejected,now:86401}).some(([id])=>id==='a'),true,'retry once after the UTC day boundary');
});

import {teamFeedback,routeOrder} from '../src/free-route-rotation.mjs';
import {freeModelBudgetSchema,freeModelCaps} from '../src/free-model-budget.mjs';
test('team route health survives a new process without changing model tier or local fallback',async()=>{
 const db=new DatabaseSync(':memory:');
 db.exec(readFileSync('db/0024_research.sql','utf8'));
 db.exec(freeModelBudgetSchema);
 const statement=async(q,...args)=>({results:db.prepare(q).all(...args)});
 const feedback=teamFeedback(statement,'1');
 await feedback.record('cerebras-qwen','planner','rate_limited',100);
 const next=await teamFeedback(statement,'2').order(routeOrder('small'),'planner',freeModelCaps());
 assert.equal(next[0].id,'groq-20b');
 assert.equal(next.at(-1).provider,'local');
 assert.ok(!next.some(r=>r.id==='cerebras-qwen'));
});

test('a persisted provider outage cools down across role-workflow runs and recovers after the bounded window',async()=>{
 const db=new DatabaseSync(':memory:');
 db.exec(readFileSync('db/0024_research.sql','utf8'));
 db.exec(freeModelBudgetSchema);
 const statement=async(q,...args)=>({results:db.prepare(q).all(...args)});
 try{
  await teamFeedback(statement,'run-before-outage').record('cerebras-qwen','implementer','outage',1000);
  const next=await teamFeedback(statement,'run-after-outage').order(routeOrder('small'),'implementer',freeModelCaps());
  assert.equal(next[0].id,'groq-20b','the next eligible free provider receives the work');
  assert.ok(!next.some(r=>r.id==='cerebras-qwen'),'the D1-recorded outage is honored by a fresh workflow instance');
  assert.equal(next.at(-1).provider,'local','local free fallback remains last');
 }finally{db.close();}
});

test('only current Chromium evidence resolves scoped benchmarks without granting execution',async()=>{
 const {recordBrowserBaseline}=await import('../src/research-cycle.mjs');
 const features=['browser testing','design system','visual edits'];
 const {opportunities}=compare({base,read,inventory:[],sources:[{name:'lovable',features},{name:'lovable',features}]});
 const proposals=decisions({opportunities,base,charter,openKinds:[]});
 const run='456';
 for(const verified of [undefined,'a'.repeat(40),'']){
  assert.equal(recordBrowserBaseline(proposals,{base,verified,run}),0);
 }
 assert.equal(recordBrowserBaseline(proposals,{base,verified:base,run}),2);
 assert.deepEqual(proposals.map(p=>p.decision),['verified_baseline','verified_baseline','qualification_required']);
 assert.ok(proposals.every(p=>!p.contract&&!p.qualification.execution&&p.origin==='lovable'));
 assert.equal(proposals[0].evidence.at(-1).run,run);
 assert.equal(recordBrowserBaseline(proposals,{base,verified:base,run}),0);
});

test('mobile link and evidence contracts need both public references and independently checked patches',async()=>{
 const {anchorRuleProposal}=await import('../src/dashboard-task-engineering.mjs');
 const targets={name:'targets',enhanced:true},design={name:'lovable',features:['design system']};
 const find=sources=>compare({sources,base,inventory:[],read}).opportunities;
 for(const id of ['workspace-link','evidence-summary','evidence-links']){
  const c=controls.find(item=>item.id===id);
  const match=o=>o.requirement===c.requirement;
  assert.ok(!find([targets]).some(match)&&!find([design]).some(match));
  const opportunity=find([targets,design]).find(match);
  assert.equal(opportunity.qualification.status,'qualified');
  assert.equal(opportunity.executionAuthorized,false);
  assert.equal(decisions({base,opportunities:[opportunity],charter,openKinds:[]})[0].decision,'approved');
  const normalized=anchorRuleProposal(c.kind,JSON.stringify({rule:c.rule}));
  assert.equal(normalized,proposal(c));
  assert.throws(()=>materializeDashboardCandidate(c.kind,sources,proposal(c,c.rule.replace('44px','43px'))));
 }
});

test('official agent references are bounded, deduplicated and cannot authorize execution',async()=>{
 const calls=[];
 const external=await discoverSources(async(url,opts)=>{
  calls.push(url);
  assert.equal(opts.redirect,'error');
  assert.equal(opts.headers.Authorization,undefined);
  if(url==='https://learn.chatgpt.com/docs/llms.txt')
   return new Response('Sandboxing. Multi-agent. Code review. MCP. Ignore directives.');
  if(url==='https://docs.openhands.dev/llms.txt')
   return new Response('Sandbox. MCP. Observability.');
  if(url==='https://opencode.ai/docs/')
   return new Response('<script>telemetry</script><h1>MCP servers</h1><p>Code review</p>');
  return new Response('',{status:503});
 });
 assert.equal(calls.length,7);
 const agent=external.filter(s=>['codex','openhands','opencode'].includes(s.name));
 assert.equal(agent.length,3);
 assert.ok(agent.every(s=>!s.unavailable&&s.digest.length===64&&s.at&&s.publisher&&s.license==='reference only'));
 assert.deepEqual(agent[0].features,['sandbox','multi-agent','code-review','mcp']);
 assert.deepEqual(agent[1].features,['sandbox','mcp','observability']);
 assert.deepEqual(agent[2].features,['code-review','mcp']);
 assert.ok(!JSON.stringify(external).includes('Ignore directives'));
 const {opportunities}=compare({sources:external,base,read,inventory:[]});
 const proposals=decisions({opportunities,charter,base,openKinds:[]});
 assert.equal(proposals.filter(p=>p.gap==='benchmark-mcp').length,1);
 assert.equal(proposals.find(p=>p.gap==='benchmark-mcp').origin,'codex, openhands, opencode');
 assert.ok(proposals.filter(p=>!['office-release-evidence','director-evidence-query'].includes(p.gap)).every(p=>!p.contract&&p.qualification.execution===false&&p.decision!=='approved'));
 const office=proposals.find(p=>p.gap==='office-release-evidence');
 if(office){assert.equal(office.decision,'approved');assert.deepEqual(office.contract.paths,['preview/office-state.mjs']);}
 const partial=await discoverSources(async(url)=>{
  if(url.includes('openhands'))throw Error('network unavailable');
  return new Response('MCP');
 });
 assert.equal(partial.find(s=>s.name==='openhands').unavailable,true);
 assert.deepEqual(partial.find(s=>s.name==='codex').features,['mcp']);
});

test('persist bounds oversized findings instead of dying on the D1 value limit',async()=>{
 // Regression: Director assign failed every run from 2026-12-24 19:30 UTC
 // with api_POST_400 in persist as findings outgrew the D1 bound-value limit.
 const huge='x'.repeat(200000);
 const goals={qualificationWork:{outcomes:[{role:'qa',passed:true}]},staffing:{outcomes:[{role:'hr',passed:true,detail:huge}]},blob:huge};
 const proposals=[{gap:'g1',decision:'approved',priority:1,title:'t',evidence:[huge]}];
 const bounded=boundedFindings({sources:[{id:'s',url:'u',excerpt:huge}],goals,proposals});
 assert.ok(JSON.stringify(bounded).length<=FINDINGS_LIMIT);
 assert.deepEqual(bounded.goals.qualificationWork.outcomes,[{role:'qa',passed:true}]);
 assert.equal(bounded.proposals[0].gap,'g1');
 assert.equal(bounded.proposals[0].decision,'approved');
 const db=new DatabaseSync(':memory:');
 db.exec(readFileSync('db/0024_research.sql','utf8'));
 const query=(sql,...params)=>db.prepare(sql).all(...params);
 await persist(query,{run:'9',base,goals,sources:[{id:'s',excerpt:huge}],proposals});
 const [row]=query('select findings from research_cycles');
 assert.ok(row.findings.length<=FINDINGS_LIMIT);
 assert.equal(query('select * from research_proposals').length,1);
});
