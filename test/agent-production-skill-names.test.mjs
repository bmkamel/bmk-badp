import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/team-skills.mjs';

test('skill-names: skillNames behaviour',()=>{
 assert.equal(typeof mod.skillNames,'function','export skillNames must exist');
 const n=mod.skillNames('quality-lead');assert.ok(n.en.length>2&&/[\u0600-\u06FF]/u.test(n.ar));
 assert.equal(mod.skillNames('nope'),null);
 assert.ok(Object.isFrozen(mod.skillNames('quality-lead')));
});
