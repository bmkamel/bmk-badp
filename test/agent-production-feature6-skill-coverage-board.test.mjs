import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/team-skills.mjs';

test('feature6-skill-coverage-board: skillCoverageBoard behaviour',()=>{
 assert.equal(typeof mod.skillCoverageBoard,'function','export skillCoverageBoard must exist');
 const b=mod.skillCoverageBoard(['quality-lead','ghost'],'en');assert.equal(b.total,2);assert.equal(b.known,1);assert.equal(b.percent,50);
 assert.equal(mod.skillCoverageBoard(null,'ar').percent,null);assert.match(mod.skillCoverageBoard(null,'ar').label,/[\u0600-\u06FF]/u);
});
