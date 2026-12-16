import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const toml = readFileSync(new URL('../self-wake/wrangler.toml', import.meta.url), 'utf8');

test('self-wake wrangler.toml matches the deploy workflow', () => {
  assert.match(toml, /^name = "badp-self-wake"$/m);
  assert.match(toml, /^main = "worker\.mjs"$/m);
  assert.match(toml, /^compatibility_date = "\d{4}-\d{2}-\d{2}"$/m);
  assert.match(toml, /crons = \["\*\/10 \* \* \* \*"\]/);
  assert.match(toml, /^GITHUB_OWNER = "bmkamel"$/m);
  assert.match(toml, /^GITHUB_REPO = "bmk-badp"$/m);
  assert.match(toml, /^STALE_MINUTES = "30"$/m);
  // Secrets are injected by the workflow, never committed here.
  assert.doesNotMatch(toml, /BADP_GITHUB_APP_PRIVATE_KEY\s*=/);
  assert.doesNotMatch(toml, /BEGIN [A-Z ]*PRIVATE KEY/);
});
