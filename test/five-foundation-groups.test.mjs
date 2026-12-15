import {test} from 'node:test';
import assert from 'node:assert/strict';
import {qualificationStatus} from '../src/qualification-evidence.mjs';
import {planFreeCapacity} from '../src/provider-capacity.mjs';
import {verifySkillEvidence} from '../src/skill-qualification.mjs';
import {nextIndependentTask} from '../src/task-coordination.mjs';
import {createProjectKnowledge} from '../src/project-knowledge.mjs';
const baseSha='a'.repeat(40);
test('agent qualification distinguishes real proposals from verified edits',()=>{
 const e={engine:'opencode',version:'1.19.6',baseSha,trusted:true,isolationPassed:true,protocolPassed:true,liveModelPassed:true};
 assert.equal(qualificationStatus('opencode',e,baseSha),'live-proposal-only');
 assert.equal(qualificationStatus('opencode',{...e,independentEditPassed:true},baseSha),'fixture-edit-verified');
 assert.equal(qualificationStatus('opencode',e,'b'.repeat(40)),'unverified');
 assert.equal(qualificationStatus('opencode',{...e,trusted:false},baseSha),'unverified');
});
test('capacity respects configured free providers and does not reserve',()=>{
 const args={rows:[{provider:'groq',day:1,requests:8,units:20000}],configured:[{id:'groq',verifiedFree:true},{id:'openrouter-free',verifiedFree:true}],day:1,requiredCalls:2};
 const result=planFreeCapacity(args);
 assert.equal(result.candidates[0].provider,'groq');assert.equal(result.reservationRequired,true);
 assert.equal(planFreeCapacity({...args,configured:[args.configured[0]]}).state,'candidate');
});
test('capacity preflight recognizes every supported free route and filters only configured providers',()=>{
 const providers=['groq','openrouter-free','cerebras','workers-ai'];
 const rows=providers.map(provider=>({provider,day:4,requests:provider==='groq'||provider==='openrouter-free'?8:0,units:0}));
 const configured=providers.map(id=>({id,verifiedFree:true}));
 const result=planFreeCapacity({rows,configured,day:4,requiredCalls:1,requiredUnits:100});
 assert.deepEqual(result.candidates.map(x=>x.provider),['cerebras','groq','workers-ai','openrouter-free']);
 assert.equal(planFreeCapacity({rows,configured:[{id:'groq',verifiedFree:true}],day:4}).state,'candidate');
 assert.equal(result.reservationRequired,true);
});
test('skill evidence scoped to version, task artifact and independent checks',()=>{
 const e={trustedVerifier:true,skillId:'OPC-001',version:'1.0.0',engine:'opencode',projectId:'p',baseSha,artifactDigest:'a'.repeat(64),checks:{'scope-validated':true,'independent-tests':true,'review-required':true}};
 assert.equal(verifySkillEvidence({skillId:'OPC-001',projectId:'p',baseSha,evidence:e}),true);
 assert.equal(verifySkillEvidence({skillId:'OPC-001',projectId:'q',baseSha,evidence:e}),false);
 assert.equal(verifySkillEvidence({skillId:'OPC-001',projectId:'p',baseSha,evidence:{...e,checks:{}}}),false);
});
test('coordination avoids overlapping repository paths',()=>{
 const a={id:'a',repository:'bmkamel/bmk-badp',paths:['src/api.mjs'],priority:0,status:'queued'};
 const b={...a,id:'b',paths:['src/jobs.mjs'],priority:1};
 assert.equal(nextIndependentTask({tasks:[a,b],active:[a]}).id,'b');
 assert.equal(nextIndependentTask({tasks:[a],active:[a]}),null);
});
test('project knowledge denies unauthorized projects and contaminated results',async()=>{
 const rows=[];const k=createProjectKnowledge({store:{insert:async e=>{rows.push(e);return e;},list:async p=>rows.filter(e=>e.projectId===p)}});
 const actor={memberships:[{projectId:'p',role:'owner'}]};
 await k.record({actor,projectId:'p',entry:{id:'d',type:'decision',text:'Use scoped tasks',baseSha}});
 assert.equal((await k.list({actor,projectId:'p'})).length,1);
 await assert.rejects(k.list({actor,projectId:'q'}),/knowledge_denied/);
 await assert.rejects(k.record({actor:{memberships:[{projectId:'p',role:'viewer'}]},projectId:'p',entry:{}}),/knowledge_denied/);
 const broken=createProjectKnowledge({store:{insert:async()=>{},list:async()=>[{projectId:'q'}]}});
 await assert.rejects(broken.list({actor,projectId:'p'}),/knowledge_scope_mismatch/);
});

