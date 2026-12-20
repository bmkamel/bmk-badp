import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/team-skills.mjs';

test('feature2-skill-coverage: skillCoverage behaviour',()=>{
 assert.equal(typeof mod.skillCoverage,'function','export skillCoverage must exist');
 const c=mod.skillCoverage(['quality-lead','ghost'],'en');assert.equal(c.percent,50);assert.equal(c.unknown,1);
 assert.equal(mod.skillCoverage([],'en').percent,null);assert.match(mod.skillCoverage([],'ar').label,/[\u0600-\u06FF]/u);
});
