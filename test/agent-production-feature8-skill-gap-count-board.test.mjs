import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/team-skills.mjs';

test('feature8-skill-gap-count-board: skillGapCountBoard behaviour',()=>{
 assert.equal(typeof mod.skillGapCountBoard,'function','export skillGapCountBoard must exist');
 const b=mod.skillGapCountBoard(['quality-lead','ghost'],'en');assert.equal(b.total,2);assert.equal(b.gaps,1);assert.equal(mod.skillGapCountBoard(['quality-lead'],'en').gaps,0);
 assert.equal(mod.skillGapCountBoard(null,'ar').total,0);assert.match(mod.skillGapCountBoard(null,'ar').label,/[\u0600-\u06FF]/u);
});
