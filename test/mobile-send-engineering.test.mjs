import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {discoverDashboardOpportunities} from '../src/dashboard-opportunity-discovery.mjs';
import {authorizeDashboardTask} from '../src/engineering-authorization.mjs';
import {mobileSendAnchor,deterministicDashboardCandidate,generateDashboardCandidate,materializeDashboardCandidate,eligibleDashboardTasks} from '../src/dashboard-task-engineering.mjs';

test('a model-only native work order accepts just a bounded mobile Send rule',async()=>{
 const path='preview/chat-page.mjs',kind='dashboard-mobile-send-affordance';
 const load=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
 const raw=load(path);
 const afterAnchor=raw.indexOf(mobileSendAnchor+'\n')+mobileSendAnchor.length+1;
 const before=raw.slice(0,afterAnchor)+raw.slice(afterAnchor).replace(/^@media \(max-width: \d+px\) \{ #send \{ width: 100%; min-height: \d+px; \} \}\n/,'');
 const sources={[path]:before};
 const inspect=(content,base)=>discoverDashboardOpportunities({base,read:p=>p===path?content:load(p)});
 const task=eligibleDashboardTasks(inspect(before,'a'.repeat(40))).find(o=>o.kind===kind);
 assert.ok(task);
 assert.deepEqual(authorizeDashboardTask({kind,opportunity:task,charter:load('docs/operating-charter.md')}).allowedFiles,[path]);
 const rule='@media (max-width: 600px) { #send { width: 100%; min-height: 52px; } }';
 const patch=replace=>JSON.stringify({patches:[{path,find:mobileSendAnchor,replace:mobileSendAnchor+'\n'+replace}]});
 assert.equal(deterministicDashboardCandidate(kind,sources),null);
 for(const invalid of [rule.replace('600','960'),rule.replace('52','23'),rule+'\nbody{display:none}',rule.replace('max-width','min-width')]){
   assert.throws(()=>materializeDashboardCandidate(kind,sources,patch(invalid)),/invalid_dashboard_patch/);
 }
 const outcomes=[];
 const result=await generateDashboardCandidate({kind,sources,opportunity:task,apiKey:'test-only',
   db:{prepare:()=>({bind:()=>({run:async()=>({meta:{changes:1}})})})},
   record:async (provider,outcome,usage)=>outcomes.push([provider,outcome,usage?.cost]),
   fetcher:async(url,options)=>{
    const req=JSON.parse(options.body);
    assert.equal(req.provider.max_price.request,0);
    assert.match(req.messages[0].content,/Generate CSS only/);
    return Response.json({choices:[{finish_reason:'stop',message:{content:patch(rule)}}],usage:{cost:0,total_tokens:42}});
   }});
 assert.deepEqual(outcomes,[['openrouter-free','accepted',0]]);
 assert.equal(result.provider,'openrouter-free');
 const after=result.result[path];
 assert.equal(after.replace('\n'+rule,''),before);
 assert.equal(inspect(after,'b'.repeat(40)).some(o=>o.kind==='mobile-send-affordance'||o.requirement==='mobile-send-affordance'),false);
 const {chatPage}=await import('data:text/javascript;base64,'+Buffer.from(after).toString('base64'));
 assert.match(chatPage('ar','dark'),/dir="rtl"/);assert.match(chatPage('en','light'),/dir="ltr"/);
 assert.ok(chatPage('ar','dark').includes(rule)&&chatPage('en','light').includes(rule));
});
