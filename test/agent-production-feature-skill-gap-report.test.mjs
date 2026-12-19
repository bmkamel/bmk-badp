import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/team-skills.mjs';

test('feature-skill-gap-report: skillGapReport behaviour',()=>{
 assert.equal(typeof mod.skillGapReport,'function','export skillGapReport must exist');
 const h=mod.skillGapReport(['quality-lead','ghost-role'],'en');assert.match(h,/ghost-role/u);assert.match(h,/gap|missing|unknown/iu);
 assert.match(mod.skillGapReport(['quality-lead'],'ar'),/dir="rtl"/u);
 assert.match(mod.skillGapReport([],'en'),/no roles|not assessed|empty/iu);
});
