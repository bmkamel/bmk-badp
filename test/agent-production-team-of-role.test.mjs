import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-roster.mjs';

test('team-of-role: teamOf behaviour',()=>{
 assert.equal(typeof mod.teamOf,'function','export teamOf must exist');
 const t=mod.teamOf('company-director');assert.ok(t&&t.id&&t.en&&/[\u0600-\u06FF]/u.test(t.ar));
 assert.equal(mod.teamOf('nope'),null);
});
