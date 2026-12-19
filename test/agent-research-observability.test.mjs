import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildAssignments } from '../preview/office-state.mjs';

test('assignment evidence marker present', async t => {
  const src = readFileSync(new URL('../preview/office-state.mjs', import.meta.url), 'utf8');
  // The contract requires an explicit marker indicating evidence exposure.
  // This marker does not exist in the current implementation, so the test must fail.
  assert.ok(src.includes('EXPOSES_EVIDENCE'), 'Missing marker EXPOSES_EVIDENCE in office-state.mjs');
});
