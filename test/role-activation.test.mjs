import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {companyRoster} from '../src/company-roster.mjs';
import {roleActivation,roleAgent,qualifyModelRole,qualifyWave,selectSquad,activationSummary,validateAdvice} from '../src/role-activation.mjs';
import {deterministicRoleIds,runDeterministicRole,greetingTest} from '../src/deterministic-roles.mjs';
import {proposeCandidate} from '../src/free-agent-pipeline.mjs';

const good={
 advice:{summary:'Refresh stale running status and wrap long Arabic titles on mobile cards.',recommendations:['Poll status after the workflow ends.'],risks:['Extra requests against the free quota.']},
 research:{findings:[{sourceId:'wcag-target-size',claim:'Pointer targets should be at least 24 by 24 CSS pixels.'}],suggestion:'Enlarge small dashboard links.'},
 contract:{id:'greeting-arabic',title:'Arabic greeting',objective:'Greet Arabic users in Arabic.',allowedPaths:['preview/greeting.mjs'],acceptance:['greet("ar") returns مرحبا'],risk:'low',searchTerms:['Hello']},
 test:{path:greetingTest.path,content:greetingTest.content},
 patch:{patches:[{path:'preview/greeting.mjs',find:"return 'Hello';",replace:"return lang==='ar'?'مرحبا':'Hello';"}],rationale:'Branch on language.'},
};
const scripted=(override={})=>{
 const calls=[];
 const infer=async({agent,messages})=>{
  calls.push(agent.id);
  const role=roleActivation.find(r=>r.id===agent.role||r.coreAgent===agent.id);
  let out=override[agent.id]??good[role.output];
  if(role.output==='review'){const checks=JSON.parse(messages[1].content).checks;out={verdict:checks.suitePassed?'approve':'reject',reasons:['checked']};}
  if(out instanceof Error)throw out;
  return {content:JSON.stringify(out),provider:'groq',model:'m',route:'groq-20b'};
 };
 return {infer,calls};
};

test('every one of the 44 roster roles has exactly one activation plan',()=>{
 assert.equal(roleActivation.length,44);
 assert.deepEqual(roleActivation.map(r=>r.id).sort(),companyRoster.map(r=>r.id).sort());
 assert.deepEqual(activationSummary(),{roles:44,model:25,deterministic:19,canShip:4,proposeOnly:5,
  waves:[{wave:1,roles:12,model:5},{wave:2,roles:10,model:7},{wave:3,roles:12,model:8},{wave:4,roles:10,model:5}]});
 for(const r of roleActivation.filter(r=>r.proposeOnly))assert.equal(r.canShip,false,r.id+' must not ship without a trusted verifier');
 for(const r of roleActivation.filter(r=>r.execution==='model')){
  const agent=roleAgent(r.id);
  assert.ok(agent.system.includes('JSON'),r.id);
  assert.equal(agent.route.at(-1).provider,'local');
 }
 assert.throws(()=>roleAgent('quality-lead'),/not_a_model_role/);
});

test('all 19 deterministic roles qualify by running their real logic, with no model call',()=>{
 assert.equal(deterministicRoleIds.length,19);
 for(const id of deterministicRoleIds){const r=runDeterministicRole(id);assert.equal(r.passed,true,id+': '+r.error);assert.equal(r.modelRequests,0);}
});

test('model roles qualify only by doing their job correctly on a fixture',async()=>{
 const {infer}=scripted();
 for(const id of ['interaction-designer','tool-evaluator','implementation-lead','integration-test-specialist','technical-writer','company-director','backend-engineer']){
  const r=await qualifyModelRole(id,{infer});
  assert.equal(r.passed,true,id+': '+r.error);
 }
 const vague={summary:'Things could be better.',recommendations:['Improve quality.'],risks:[]};
 assert.equal((await qualifyModelRole('solution-architect',{infer:scripted({'solution-architect':vague}).infer})).passed,false,'ungrounded advice fails');
 const wrongPatch={patches:[{path:'preview/greeting.mjs',find:"return 'Hello';",replace:"return 'مرحبا';"}],rationale:'x'};
 assert.equal((await qualifyModelRole('maintenance-engineer',{infer:scripted({'maintenance-engineer':wrongPatch}).infer})).passed,false,'patch that breaks English fails the locked test');
 const vacuousTest={path:greetingTest.path,content:"import test from 'node:test';\nimport assert from 'node:assert/strict';\nimport {greet} from '../preview/greeting.mjs';\ntest('x',()=>assert.ok(greet));\n"};
 assert.equal((await qualifyModelRole('integration-test-specialist',{infer:scripted({'integration-test-specialist':vacuousTest}).infer})).passed,false,'a test that passes on base proves nothing');
 const yesMan=async({agent})=>({content:JSON.stringify({verdict:'approve',reasons:['ok']}),route:'groq-120b'});
 assert.equal((await qualifyModelRole('company-director',{infer:yesMan})).passed,false,'a reviewer that approves failing work fails');
});

test('a wave runs every role once and stops cleanly when free capacity is exhausted',async()=>{
 const {infer,calls}=scripted();
 const wave1=await qualifyWave(1,{infer});
 assert.equal(wave1.planned,12);assert.equal(wave1.qualified.length,12,JSON.stringify(wave1.results.filter(r=>!r.passed)));
 assert.equal(calls.length,6,'five model roles; the director answers two samples');
 const exhausted=scripted({'interaction-designer':Error('free_capacity_exhausted')});
 const wave2=await qualifyWave(2,{infer:exhausted.infer});
 assert.ok(wave2.results.length<wave2.planned,'remaining roles wait for the next window');
});

test('squads come only from qualified roles, with the implementer chosen by path and topic',()=>{
 const core=['product-owner','unit-test-specialist','frontend-engineer','company-director','quality-lead','scope-reviewer'];
 const base={title:'t',risk:'low',acceptance:['a']};
 assert.equal(selectSquad({...base,allowedPaths:['docs/acceptance.md'],objective:'Clarify docs'},[...core,'technical-writer']).implementer,'technical-writer');
 assert.equal(selectSquad({...base,allowedPaths:['docs/acceptance.md'],objective:'Clarify docs'},core).implementer,'frontend-engineer','falls back while the writer is unqualified');
 assert.equal(selectSquad({...base,allowedPaths:['preview/chat-page.mjs'],objective:'Fix Arabic RTL label wrapping'},[...core,'localization-specialist']).implementer,'localization-specialist');
 assert.deepEqual(selectSquad({...base,allowedPaths:['preview/chat-page.mjs'],objective:'Improve focus contrast on mobile layout'},[...core,'accessibility-designer','interaction-designer']).advisors,['accessibility-designer','interaction-designer']);
 assert.equal(selectSquad({...base,allowedPaths:['preview/chat-page.mjs'],objective:'x'},core.filter(r=>r!=='company-director')),null,'no squad without an independent reviewer');
 assert.throws(()=>validateAdvice({summary:'s',recommendations:['r'],risks:[],extra:1},['s']),/invalid_advice/);
});

test('the shadow pipeline uses the selected squad: advisors first, then the path-matched implementer',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'badp-squad-'));
 try{
  mkdirSync(join(dir,'docs'));writeFileSync(join(dir,'docs/guide.md'),'# Guide\nHello\n');
  const contract={id:'guide-accessibility',title:'Accessibility guide',objective:'Document focus contrast checks for the mobile layout.',allowedPaths:['docs/guide.md'],acceptance:['guide mentions focus'],risk:'low',searchTerms:['Hello']};
  const advice={summary:'Describe focus contrast checks for the mobile layout.',recommendations:['Mention visible focus.'],risks:[]};
  const lockedTest={path:'test/agent-guide-accessibility.test.mjs',content:"import test from 'node:test';\nimport assert from 'node:assert/strict';\nimport {readFileSync} from 'node:fs';\ntest('focus',()=>assert.match(readFileSync(new URL('../docs/guide.md',import.meta.url),'utf8'),/focus/));\n"};
  const patch={patches:[{path:'docs/guide.md',find:'Hello',replace:'Check visible focus contrast.'}],rationale:'r'};
  const calls=[];
  const infer=async({agent})=>{calls.push(agent.id);const map={planner:contract,'accessibility-designer':advice,'interaction-designer':advice,'test-author':lockedTest,'technical-writer':patch};
   return {content:JSON.stringify(map[agent.id]),provider:'groq',model:'m',route:'groq-20b'};};
  const qualified=['product-owner','unit-test-specialist','frontend-engineer','company-director','quality-lead','scope-reviewer','technical-writer','accessibility-designer','interaction-designer'];
  const proposal=await proposeCandidate({base:'d'.repeat(40),editableFiles:['docs/guide.md'],readFile:p=>readFileSync(join(dir,p),'utf8'),infer,
   squad:c=>selectSquad(c,qualified),agentFor:roleAgent});
  assert.deepEqual(calls,['planner','accessibility-designer','interaction-designer','test-author','technical-writer']);
  assert.equal(proposal.squad.implementer,'technical-writer');assert.equal(proposal.published,false);
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('the qualified-role register names real roles, each with the run that proved it',async()=>{
 const {readFileSync}=await import('node:fs');
 const register=JSON.parse(readFileSync(new URL('../config/qualified-roles.json',import.meta.url),'utf8'));
 for(const [id,entry] of Object.entries(register.roles)){
  const role=roleActivation.find(r=>r.id===id);
  assert.ok(role,id+' is a roster role');
  assert.equal(entry.wave,role.wave,id);
  assert.match(entry.run,/^[1-9][0-9]{6,19}$/u,id+' cites a workflow run');
  assert.equal(entry.execution,role.execution,id);
 }
});

test('a rejected reply gets one repair turn with the exact error, and a second failure is final',async()=>{
 const tooMany={summary:'Refresh stale running status on mobile cards.',recommendations:['a','b','c','d'],risks:[]};
 let turns=[];
 const fixesOnRepair=async({messages})=>{turns.push(messages.length);
  return {content:JSON.stringify(JSON.parse(messages[1].content).repairFeedback?good.advice:tooMany),route:'groq-20b'};};
 const r=await qualifyModelRole('interaction-designer',{infer:fixesOnRepair});
 assert.equal(r.passed,true,r.error);assert.deepEqual(turns,[2,2]);
 turns=[];
 const neverFixes=async({messages})=>{turns.push(messages.length);
  if(turns.length===2)assert.match(JSON.parse(messages[1].content).repairFeedback.validationError,/invalid_advice_recommendations/);
  return {content:JSON.stringify(tooMany),route:'groq-20b'};};
 const failed=await qualifyModelRole('interaction-designer',{infer:neverFixes});
 assert.equal(failed.passed,false);assert.equal(failed.error,'invalid_advice_recommendations');assert.deepEqual(turns,[2,2],'exactly one repair');
 assert.throws(()=>validateAdvice({summary:'s',recommendations:['r'],risks:['x'.repeat(301)]},['s']),/invalid_advice_item/);
 assert.throws(()=>validateAdvice({summary:'s',recommendations:[{text:'r'}],risks:[]},['s']),/invalid_advice_item/);
});
