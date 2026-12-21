import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { roleProfiles } from '../preview/office-roles.mjs';

// The test ensures that the source file contains the exact marker
// data-badp-maintenance="bilingual-labels".  It should fail on the
// original code (marker absent) and pass only after the marker is
// added by the implementation.

const source = fs.readFileSync(new URL('../preview/office-roles.mjs', import.meta.url), 'utf8');

test('office-roles contains bilingual labels marker', () => {
  const marker = 'data-badp-maintenance="bilingual-labels"';
  assert.ok(source.includes(marker), `Marker ${marker} not found in source`);
});
