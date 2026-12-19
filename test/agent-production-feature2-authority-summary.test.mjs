import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-roles.mjs';

test('feature2-authority-summary: authoritySummary behaviour',()=>{
 assert.equal(typeof mod.authoritySummary,'function','export authoritySummary must exist');
 const r=mod.roleProfiles[0];const s=mod.authoritySummary(r.id);assert.equal(s.known,true);assert.equal(s.authorityKind,r.authorityKind);
 assert.equal(mod.authoritySummary('nope').known,false);assert.equal(mod.authoritySummary('nope').authorityKind,null);
});
