import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-roster.mjs';

test('is-active-role: isActiveRole behaviour',()=>{
 assert.equal(typeof mod.isActiveRole,'function','export isActiveRole must exist');
 assert.equal(mod.isActiveRole(mod.activeOfficeRoster[0].id),true);
 assert.equal(mod.isActiveRole('nope'),false);
});
