import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/team-skills.mjs';

test('feature8-skill-known-board: skillKnownBoard behaviour',()=>{
 assert.equal(typeof mod.skillKnownBoard,'function','export skillKnownBoard must exist');
 const b=mod.skillKnownBoard(['quality-lead','ghost'],'en');assert.equal(b[0].known,true);assert.equal(b[1].known,false);
 assert.deepEqual([...mod.skillKnownBoard(null,'en')],[]);assert.match(mod.skillKnownBoard(['ghost'],'ar')[0].label,/[\u0600-\u06FF]/u);
});
