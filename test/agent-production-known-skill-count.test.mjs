import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/team-skills.mjs';

test('known-skill-count: knownSkillCount behaviour',()=>{
 assert.equal(typeof mod.knownSkillCount,'function','export knownSkillCount must exist');
 assert.equal(mod.knownSkillCount(['quality-lead','nope','company-director']),2);
 assert.equal(mod.knownSkillCount(null),0);
});
