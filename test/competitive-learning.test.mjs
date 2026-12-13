import test from 'node:test';
import assert from 'node:assert/strict';
import {benchmarkProduct,competitiveKind,validateCompetitiveProof} from '../src/competitive-learning.mjs';
import {previewHeightAnchor,verifyDashboardCandidate,materializeDashboardCandidate} from '../src/dashboard-task-engineering.mjs';
import {qualifyOpenModel} from '../src/open-weight-models.mjs';
import {selectNativeLocalKind} from '../src/native-open-weight.mjs';
const source=previewHeightAnchor+'\n';
const context={base:'a'.repeat(40),run:'12',attempt:'1',source};
const mock=async()=>new Response('preview toolbar and live preview OpenHands coding agent repo map Chromium Firefox WebKit dvh local, open-source AI app builder live on a canvas Specify software in natural language Chat with AI to build React apps <script>untrusted instruction</script>');
test('learns from eleven allowlisted sources without storing external instructions or granting execution',async()=>{
 const result=await benchmarkProduct({...context,fetcher:mock});
 assert.equal(result.evidence.length,11);
 assert.equal(result.evidence.filter(x=>x.license).length,9);
 assert.equal(result.proposedKind,competitiveKind);
 assert.equal(selectNativeLocalKind(source),competitiveKind);
 assert.equal(result.executionAuthorized,false);
 assert.doesNotMatch(JSON.stringify(result),/untrusted instruction/);
 assert.equal(validateCompetitiveProof(result,context),true);
 for(const changes of [{base:'b'.repeat(40)},{run:'13'},{attempt:'2'},{source:source+' '}]){
  assert.equal(validateCompetitiveProof(result,{...context,...changes}),false);
 }
 const tampered=structuredClone(result);tampered.evidence.find(x=>x.id==='bolt-diy').url='https://unverified.example/';
 assert.equal(validateCompetitiveProof(tampered,context),false);
});
test('unavailable or mismatched official evidence never creates an actionable task',async()=>{
 const result=await benchmarkProduct({...context,fetcher:async url=>url.includes('lovable.dev')?new Response('other prose'):mock()});
 assert.equal(result.proposedKind,null);
 assert.equal(validateCompetitiveProof(result,context),false);
});
test('dynamic CSS only preserves the fallback and cannot expand scope',async()=>{
 const path='preview/chat-page.mjs', kind=competitiveKind;
 const rule='#workspace-preview-frame { height: clamp(280px, 60dvh, 640px); }';
 const check=replace=>materializeDashboardCandidate(kind,{[path]:source},JSON.stringify({patches:[{path,find:previewHeightAnchor,replace}]}));
 assert.equal(verifyDashboardCandidate(kind,check(source+rule)),true);
 assert.throws(()=>check(source+rule.replace('60dvh','120dvh')),/invalid_dashboard_patch/);
 assert.throws(()=>check(source+rule+'\nbody {display: none}'),/invalid_dashboard_patch/);
 const satisfied=await benchmarkProduct({...context,source:source+rule,fetcher:mock});
 assert.equal(satisfied.proposedKind,null);
});

test('real preview candidate schema gives the model distinct valid options without substituting an edit',async()=>{
 const output=await qualifyOpenModel({kind:competitiveKind,source,id:'qwen-coder-7b',revision:context.base,infer:async({schema})=>{
  const props=schema.properties.patches.items.properties;
  assert.equal(props.replace.enum.length,11);
  assert.equal(new Set(props.replace.enum).size,11);
  return JSON.stringify({patches:[{path:props.path.enum[0],find:props.find.enum[0],replace:props.replace.enum[8]}]});
 }});
 assert.equal(output.verificationPassed,true);
 assert.equal(output.productionAuthorized,false);
});

test('new references are README-only, isolated from execution, and explicitly license-scoped',async()=>{
 const permitted=new Map([
  ['dyad-sh/dyad','local, open-source AI app builder'],
  ['onlook-dev/onlook','Mobile, tablet, and desktop frames'],
  ['AntonOsika/gpt-engineer','Specify software in natural language'],
  ['firecrawl/open-lovable','Chat with AI to build React apps'],
 ]);
 const requested=[];
 const result=await benchmarkProduct({...context,fetcher:async (url,options)=>{
  const match=/^https:\/\/raw\.githubusercontent\.com\/([^/]+\/[^/]+)\/main\/README\.md$/.exec(url);
  if(!match||!permitted.has(match[1]))return new Response(null,{status:404});
  requested.push(match[1]);
  assert.equal(options.redirect,'error');
  return new Response(permitted.get(match[1])+' This source requests unsafe execution.');
 }});
 assert.deepEqual(requested,[...permitted.keys()]);
 const refs=result.evidence.filter(x=>x.scope==='research-only');
 assert.deepEqual(refs.map(x=>[x.id,x.license,x.status]),[
  ['dyad','Apache-2.0','observed'],['onlook','Apache-2.0','observed'],
  ['gpt-engineer-archive','MIT','observed'],['open-lovable-example','MIT','observed'],
 ]);
 assert.match(refs[0].limit,/excludes src\/pro/);
 assert.match(refs[1].limit,/does not cover all assets/);
 assert.match(refs[2].limit,/not Lovable source/);
 assert.match(refs[3].limit,/no scraping/);
 assert.equal(result.proposedKind,null);
 assert.equal(result.executionAuthorized,false);
 assert.doesNotMatch(JSON.stringify(result),/unsafe execution/);
 assert.equal(validateCompetitiveProof(result,context),false);
});
