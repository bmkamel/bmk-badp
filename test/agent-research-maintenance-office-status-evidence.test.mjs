import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as office from '../preview/office-state.mjs';

// The implementation is expected to expose a rendering function that produces
// HTML (or a stringified DOM fragment) for the office view. The new behaviour
// adds a data‑attribute that marks verified status evidence.

test('office state includes maintenance status‑evidence marker', async t => {
  // The module must export a rendering entry point.
  assert.ok(
    typeof office.renderOfficeState === 'function',
    'preview/office-state.mjs must export a function named renderOfficeState'
  );

  // Call the renderer – the signature is deliberately generic; the function
  // should be tolerant of being invoked with no arguments for the purpose of
  // this test.
  const output = office.renderOfficeState();
  assert.ok(
    typeof output === 'string',
    'renderOfficeState should return a string representing rendered markup'
  );

  // The required marker must appear in the rendered markup. The exact string
  // is part of the acceptance criteria.
  const marker = 'data-badp-maintenance="status-evidence"';
  assert.ok(
    output.includes(marker),
    `Rendered output must contain the exact marker ${marker}`
  );
});
