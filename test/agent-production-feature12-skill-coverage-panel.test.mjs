import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/team-skills.mjs';

test('feature12-skill-coverage-panel: skillCoveragePanel behaviour',()=>{
 assert.equal(typeof mod.skillCoveragePanel,'function','export skillCoveragePanel must exist');
 const h=mod.skillCoveragePanel(['quality-lead','ghost'],'en');assert.match(h,/ghost/u);assert.match(h,/<section/u);
 assert.match(mod.skillCoveragePanel(['quality-lead'],'ar'),/dir="rtl"/u);
 assert.match(mod.skillCoveragePanel([],'en'),/no|empty|not assessed/iu);
});
