import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/team-skills.mjs';

test('feature7-skill-practice-board: skillPracticeBoard behaviour',()=>{
 assert.equal(typeof mod.skillPracticeBoard,'function','export skillPracticeBoard must exist');
 const b=mod.skillPracticeBoard(['quality-lead','ghost'],'en');assert.equal(b[0].mode,'practice');assert.equal(b[1].mode,'train');assert.equal(b[1].known,false);
 assert.deepEqual([...mod.skillPracticeBoard(null,'en')],[]);assert.match(mod.skillPracticeBoard(['ghost'],'ar')[0].label,/[\u0600-\u06FF]/u);
});
