import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { skillGapReport } from '../preview/team-skills.mjs';

// The test ensures that when no roles are provided, the rendered output
// contains the maintenance marker indicating an empty state.
// Before the change this marker is absent, so the assertion will fail.

test('skillGapReport renders empty-state marker when no roles', () => {
  const html = skillGapReport([], 'en');
  // The marker should appear somewhere in the output.
  assert.match(html, /data-badp-maintenance="empty-state"/);
});