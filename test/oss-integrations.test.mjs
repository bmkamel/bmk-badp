import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runPromptfooGate, evaluateAssertion, promptfooConfig, buildCodingLane,
  langfuseTrace, langfuseBatch, lessonRecord, mem0AddRequest, qdrantPoint, retrieveLessons } from '../src/oss-integrations.mjs';

test('promptfoo gate passes deterministically, unknown assertions fail', () => {
  const r = runPromptfooGate(); assert.equal(r.pass, true); assert.ok(r.total >= 9);
  assert.equal(evaluateAssertion('x', { type: 'llm-rubric', value: 'good' }), false);
  assert.equal(promptfooConfig().providers[0].id.includes('exec:'), true);
});
test('coding lane: sandbox, free model, pinned, feeds verify/review/publish', () => {
  const ok = buildCodingLane({ tool: 'opencode', pinnedVersion: '1.2.3', model: 'ollama/qwen', prompt: 'fix', allowedPaths: ['src/a.mjs'] });
  assert.equal(ok.ok, true); assert.equal(ok.sandbox.network, 'none'); assert.equal(ok.sandbox.hostCredentials, false);
  assert.deepEqual(ok.handoff.stages, ['verify', 'review', 'publish']); assert.equal(ok.handoff.selfApproval, false);
  for (const bad of [{ tool: 'opencode', pinnedVersion: 'latest', model: 'ollama/q', prompt: 'x' },
                     { tool: 'openhands', pinnedVersion: '1', model: 'openai/gpt', prompt: 'x' },
                     { tool: 'opencode', pinnedVersion: '1', model: 'free/x', prompt: 'x', allowedPaths: ['.github/workflows/ci.yml'] }])
    assert.equal(buildCodingLane(bad).ok, false);
});
test('langfuse: self-host only, secrets redacted', () => {
  const t = langfuseTrace({ stage: 'review', lane: 'office', status: 'reject', metadata: { note: 'key sk-abcdefgh12345678' } });
  assert.equal(JSON.stringify(t).includes('sk-abcdefgh'), false);
  assert.equal(langfuseBatch([t], {}).enabled, false);
  assert.equal(langfuseBatch([t], { LANGFUSE_HOST: 'https://cloud.langfuse.com', LANGFUSE_PUBLIC_KEY: 'p', LANGFUSE_SECRET_KEY: 's' }).enabled, false);
  assert.equal(langfuseBatch([t], { LANGFUSE_HOST: 'http://localhost:3000', LANGFUSE_PUBLIC_KEY: 'p', LANGFUSE_SECRET_KEY: 's' }).enabled, true);
  assert.equal(langfuseTrace({ stage: 'bogus' }), null);
});
test('mem0/qdrant lessons + offline retrieval, secret lessons rejected', () => {
  const l = lessonRecord({ rejectReason: 'invalid_red_test anchor', lane: 'office', contractId: 'c1', fix: 'exact anchor' });
  assert.ok(mem0AddRequest(l)); assert.ok(qdrantPoint(l, [0.1, 0.2], 1)); assert.equal(qdrantPoint(l, [], 1), null);
  assert.equal(lessonRecord({ rejectReason: 'token ghp_abcdefgh12345678' }), null);
  assert.equal(retrieveLessons([l], 'anchor test failure')[0], l);
});

test('aider fallback lane, inspect eval, litellm free-only config', async () => {
  const m = await import('../src/oss-integrations.mjs');
  const lane = m.buildCodingLane({ tool: 'aider', pinnedVersion: 'aider==0.86.0', model: 'ollama/qwen', prompt: 'implement task', allowedPaths: ['preview/chat.mjs'] });
  assert.equal(lane.ok, true); assert.equal(lane.handoff.selfApproval, false);
  assert.ok(m.inspectEvalTask({ name: 'badp-impl', samples: [{ input: 'x', target: 'y' }] }));
  assert.equal(m.inspectEvalTask({ name: 'badp-impl', samples: [] }), null);
  const cfg = m.litellmConfig([{ name: 'local', model: 'ollama/qwen' }, { name: 'paid', model: 'openai/gpt' }]);
  assert.equal(cfg.model_list.length, 1);
  assert.equal(m.litellmConfig([{ name: 'paid', model: 'openai/gpt' }]), null);
});
