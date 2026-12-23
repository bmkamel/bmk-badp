import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/team-skills.mjs';

test('feature9-skill-coverage-share-board: skillCoverageShareBoard behaviour',()=>{
 assert.equal(typeof mod.skillCoverageShareBoard,'function','export skillCoverageShareBoard must exist');
 const b=mod.skillCoverageShareBoard(['quality-lead','ghost'],'en');assert.equal(b.known,1);assert.equal(b.percent,50);
 assert.equal(mod.skillCoverageShareBoard(null,'en').percent,null);assert.match(mod.skillCoverageShareBoard(null,'ar').label,/[\u0600-\u06FF]/u);
});
