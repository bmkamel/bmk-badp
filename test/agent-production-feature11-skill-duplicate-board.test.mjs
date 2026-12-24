import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/team-skills.mjs';

test('feature11-skill-duplicate-board: skillDuplicateBoard behaviour',()=>{
 assert.equal(typeof mod.skillDuplicateBoard,'function','export skillDuplicateBoard must exist');
 const b=mod.skillDuplicateBoard(['quality-lead','quality-lead','ghost'],'en');assert.equal(b.total,3);assert.equal(b.unique,2);assert.equal(b.duplicates,1);
 assert.equal(mod.skillDuplicateBoard(null,'en').total,0);assert.match(mod.skillDuplicateBoard(null,'ar').label,/[\\u0600-\\u06FF]/u);
});
