import assert from 'node:assert/strict';
import test from 'node:test';
import {taskCardsAnchor,materializeDashboardCandidate,verifyDashboardCandidate,deterministicDashboardCandidate} from '../src/dashboard-task-engineering.mjs';
import {discoverDashboardOpportunities} from '../src/dashboard-opportunity-discovery.mjs';
import {authorizeDashboardTask} from '../src/engineering-authorization.mjs';

const path='preview/chat-page.mjs';
const kind='dashboard-task-cards';
const sources={[path]:'<style>\n'+taskCardsAnchor+'\n</style>\n<form>unchanged</form>'};
const css='@media (min-width: 768px) { #engineering-history { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; } #engineering-history li { padding: 16px; } }';
const proposal=(suffix,find=taskCardsAnchor)=>JSON.stringify({patches:[{path,find,replace:taskCardsAnchor+'\n'+suffix}]});
test('discover, authorize, and validate a single responsive CSS change',()=>{
 const base='a'.repeat(40);
 const found=discoverDashboardOpportunities({base,read:file=>sources[file]??''}).find(i=>i.requirement==='task-cards');
 assert.deepEqual(authorizeDashboardTask({kind,opportunity:found,charter:'Continuous evidence-based research and controlled self-improvement are R1 scope under owner direction.'}).allowedFiles,[path]);
 const changed=materializeDashboardCandidate(kind,sources,proposal(css));
 assert.equal(changed[path],sources[path].replace(taskCardsAnchor,taskCardsAnchor+'\n'+css));
 assert.equal(verifyDashboardCandidate(kind,changed),true);
 assert.equal(discoverDashboardOpportunities({base,read:file=>changed[file]??''}).some(i=>i.requirement==='task-cards'),false);
 assert.equal(deterministicDashboardCandidate(kind,sources),null);
});
test('reject unrelated styles, mobile overrides, URLs and alternate anchors',()=>{
 for(const bad of [css+' body { display:none }',css.replace('768px','300px'),css.replace('gap: 16px','background: url(example)'),css.replace('repeat(2','repeat(3')]){
  assert.throws(()=>materializeDashboardCandidate(kind,sources,proposal(bad)),/invalid_dashboard_patch/);
 }
 assert.throws(()=>materializeDashboardCandidate(kind,sources,proposal(css,'<style>')),/invalid_dashboard_patch/);
});

test('cards model transport requests one CSS patch and serves no JavaScript instruction',async()=>{
  const {generateDashboardCandidate}=await import('../src/dashboard-task-engineering.mjs');
  const db={prepare(){return {bind(){return {run:async()=>({meta:{changes:1}})}}}}};
  let called=false;
  const result=await generateDashboardCandidate({kind,sources,opportunity:{},db,apiKey:'fixture',record:()=>{},fetcher:async(_url,init)=>{
    called=true;
    const prompt=JSON.parse(init.body).messages[0].content;
    assert.match(prompt,/exactly one object/);
    assert.match(prompt,/No JavaScript/);
    return Response.json({choices:[{finish_reason:'stop',message:{content:proposal(css)}}],usage:{cost:0}});
  }});
  assert.equal(called,true);
  assert.equal(result.provider,'openrouter-free');
});
