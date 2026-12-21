import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/team-skills.mjs';

test('feature5-skill-board: skillBoard behaviour',()=>{
 assert.equal(typeof mod.skillBoard,'function','export skillBoard must exist');
 const b=mod.skillBoard(['quality-lead','ghost'],'en');assert.equal(b[0].known,true);assert.equal(b[1].known,false);assert.notEqual(b[0].label,b[1].label);
 assert.deepEqual([...mod.skillBoard(null,'en')],[]);assert.match(mod.skillBoard(['ghost'],'ar')[0].label,/[؀-ۿ]/u);
});
