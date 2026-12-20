import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/team-skills.mjs';

test('practice-checklist: practiceChecklist behaviour',()=>{
 assert.equal(typeof mod.practiceChecklist,'function','export practiceChecklist must exist');
 assert.equal(mod.practiceChecklist('quality-lead','en').length,1);
 assert.match(mod.practiceChecklist('quality-lead','ar')[0],/[\u0600-\u06FF]/u);
 assert.deepEqual([...mod.practiceChecklist('nope','en')],[]);
});
