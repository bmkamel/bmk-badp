import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/team-skills.mjs';

test('feature3-training-plan: trainingPlan behaviour',()=>{
 assert.equal(typeof mod.trainingPlan,'function','export trainingPlan must exist');
 const p=mod.trainingPlan(['quality-lead','ghost-role'],'en');assert.equal(p[1].action,'train');assert.equal(p[0].action,'practice');
 assert.deepEqual([...mod.trainingPlan(null,'en')],[]);
 assert.match(mod.trainingPlan(['ghost-role'],'ar')[0].label,/[\u0600-\u06FF]/u);
});
