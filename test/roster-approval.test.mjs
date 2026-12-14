import assert from 'node:assert/strict';
import test from 'node:test';
import {roleProfiles} from '../preview/office-roles.mjs';
import {officeRoster} from '../preview/office-roster.mjs';

// Decisions recorded in the approved roster review (2026-12-14).
test('only the product owner decides scope; the implementation lead allocates paths', () => {
  assert.deepEqual(roleProfiles.filter(p => p.authorityKind === 'scope').map(p => p.id), ['product-owner']);
  const lead = roleProfiles.find(p => p.id === 'implementation-lead');
  assert.equal(lead.authorityKind, 'allocate');
  assert.match(lead.authority.en, /cannot change scope/);
});

test('the staffing role carries one name in both languages', () => {
  const scout = officeRoster.find(r => r.id === 'staffing-scout');
  assert.equal(scout.title, 'HR manager');
  assert.equal(scout.titleAr, 'مدير الموارد البشرية');
});
