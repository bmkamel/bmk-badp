import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {roleProfiles} from '../preview/office-roles.mjs';

// Read the source file to check for the exact marker string
const source = fs.readFileSync(new URL('../preview/office-roles.mjs', import.meta.url), 'utf8');

test('keyboard focus marker is present in preview/office-roles.mjs', () => {
  const marker = 'data-badp-maintenance="keyboard-focus"';
  assert.ok(source.includes(marker), `Marker ${marker} not found in preview/office-roles.mjs`);
});

// Ensure the roleProfiles array is still correctly constructed
test('roleProfiles length and integrity', () => {
  assert.strictEqual(roleProfiles.length, 44, 'roleProfiles length should be 44');
});