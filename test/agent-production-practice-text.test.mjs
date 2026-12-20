import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/team-skills.mjs';

test('practice-text: skillPractice behaviour',()=>{
 assert.equal(typeof mod.skillPractice,'function','export skillPractice must exist');
 assert.ok(mod.skillPractice('quality-lead','en').length>5);assert.match(mod.skillPractice('quality-lead','ar'),/[\u0600-\u06FF]/u);
 assert.equal(mod.skillPractice('nope','en'),null);
});
