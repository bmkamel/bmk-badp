import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  OSS_AGENT_STACK, CATEGORIES, validateStack, stackSummary, productionEligible,
} from '../src/oss-agent-stack.mjs';

test('registry passes licence/category/gate validation', () => {
  assert.deepEqual(validateStack(), []);
});

test('every category has at least one usable tool', () => {
  for (const c of CATEGORIES) {
    assert.ok(OSS_AGENT_STACK.some((t) => t.category === c && t.status !== 'reject'), c);
  }
});

test('no non-permissive tool is adopted for embedding', () => {
  const bad = OSS_AGENT_STACK.filter(
    (t) => t.status === 'adopt' && !['MIT', 'Apache-2.0', 'BSD-3-Clause', 'BSD-2-Clause'].includes(t.licence));
  assert.deepEqual(bad, []);
});

test('archived and source-available tools are rejected, not silently used', () => {
  for (const id of ['autogen', 'daytona', 'inngest', 'firecrawl', 'phoenix']) {
    assert.equal(OSS_AGENT_STACK.find((t) => t.id === id).status, 'reject', id);
  }
});

test('production eligibility requires adopted status and evidenced gates', () => {
  const t = OSS_AGENT_STACK.find((x) => x.id === 'opencode');
  assert.equal(productionEligible(t, []), false);
  assert.equal(productionEligible(t, [...t.gates]), true);
  const gated = OSS_AGENT_STACK.find((x) => x.id === 'unsloth-core');
  assert.equal(productionEligible(gated, [...gated.gates]), false);
});

test('summary counts are consistent', () => {
  const s = stackSummary();
  assert.equal(s.adopt + s.gated + s.reject, s.total);
  assert.ok(s.total >= 35);
});
