import {test} from 'node:test';
import assert from 'node:assert/strict';
import {skills,functionalRoles,resolveSkill} from '../src/skill-registry.mjs';
import {createSkillOrchestrator} from '../src/skill-orchestrator.mjs';
test('48 unique versioned skills and 16 advisory roles',()=>{
 assert.equal(skills.length,48);assert.equal(new Set(skills.map(s=>s.id)).size,48);assert.equal(functionalRoles.length,16);
 assert.ok(skills.every(s=>s.state==='defined'&&s.maxModelCalls===2&&!s.permissions.includes('publish')));
 assert.ok(functionalRoles.every(r=>r.authority==='advisory-only'));
});
test('skill resolution requires project, engine and verified evidence',()=>{
 const project={agentExecutionEnabled:true,allowedEngines:['aider'],allowedSkills:['ADR-001']};
 const args={id:'ADR-001',engine:'aider',project,verifiedSkillIds:['ADR-001']};
 assert.equal(resolveSkill(args).id,'ADR-001');
 for(const bad of [{engine:'opencode'},{verifiedSkillIds:[]},{project:{...project,allowedSkills:[]}},{project:{...project,agentExecutionEnabled:false}}])assert.throws(()=>resolveSkill({...args,...bad}),/skill_not_admitted/);
});
test('orchestrator blocks unverified skill without invoking runner',async()=>{
 let calls=0;const events=[];
 const o=createSkillOrchestrator({projects:{get:async()=>({id:'p',repository:'bmkamel/bmk-badp',agentExecutionEnabled:true,allowedEngines:['aider'],allowedSkills:['ADR-001']})},verification:{get:async()=>({})},runner:{run:async()=>{calls++;}},audit:{append:async e=>events.push(e)}});
 await assert.rejects(o.run({projectId:'p',taskId:'t',task:'patch',job:{repository:'bmkamel/bmk-badp'},skillByEngine:{aider:'ADR-001'}}),/no_qualified_skill_engine/);
 assert.equal(calls,0);assert.equal(events[0].state,'blocked');
});
