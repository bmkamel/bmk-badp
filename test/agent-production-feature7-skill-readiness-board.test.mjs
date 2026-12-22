import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/team-skills.mjs';

test('feature7-skill-readiness-board: skillReadinessBoard behaviour',()=>{
 assert.equal(typeof mod.skillReadinessBoard,'function','export skillReadinessBoard must exist');
 const b=mod.skillReadinessBoard(['quality-lead'],'en');assert.equal(b.ready,true);assert.equal(b.gaps,0);assert.equal(mod.skillReadinessBoard(['quality-lead','ghost'],'en').ready,false);
 assert.equal(mod.skillReadinessBoard(null,'ar').ready,false);assert.match(mod.skillReadinessBoard(null,'ar').label,/[\u0600-\u06FF]/u);
});
