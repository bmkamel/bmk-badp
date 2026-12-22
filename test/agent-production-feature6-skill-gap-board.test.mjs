import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/team-skills.mjs';

test('feature6-skill-gap-board: skillGapBoard behaviour',()=>{
 assert.equal(typeof mod.skillGapBoard,'function','export skillGapBoard must exist');
 const b=mod.skillGapBoard(['quality-lead','ghost'],'en');assert.equal(b[0].action,'practice');assert.equal(b[1].action,'train');assert.equal(b[1].known,false);
 assert.deepEqual([...mod.skillGapBoard(null,'en')],[]);assert.match(mod.skillGapBoard(['ghost'],'ar')[0].label,/[\u0600-\u06FF]/u);
});
