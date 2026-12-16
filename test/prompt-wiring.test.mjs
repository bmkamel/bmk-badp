import test from 'node:test';
import assert from 'node:assert/strict';
import {message, gatedUserPayload} from '../src/free-agent-pipeline.mjs';
import {PROFESSIONAL_STANDARD} from '../src/prompt-contracts.mjs';

const agent = {role: 'implementer', system: 'You are the implementer.', schema: {type: 'object', required: ['patches']}};

test('every generated prompt carries the professional standard', () => {
  const [system, user] = message(agent, {task: 'x'});
  assert.ok(system.content.includes(PROFESSIONAL_STANDARD));
  assert.ok(system.content.includes('never a paid route'));
  assert.equal(JSON.parse(user.content).requiredOutputSchema.required[0], 'patches');
});

test('explicit weak promptContract is rejected before generation', () => {
  assert.throws(() => message(agent, {promptContract: {goal: 'improve stuff'}}),
    /prompt_contract_rejected/);
});

test('explicit strong promptContract passes and embeds its score', () => {
  const payload = gatedUserPayload(agent, {promptContract: {
    kind: 'implementation',
    goal: 'Add prompt gating to dispatch so weak prompts are rejected before free quota is spent.',
    context: 'Dispatch sends ad-hoc strings to free providers; agents miss scope and evidence, causing rework across the team. '.repeat(2),
    acceptanceCriteria: ['Tests pass with zero failures.', 'Rejected prompts make zero provider calls.', 'Every dispatch logs its prompt score.'],
    allowedPaths: ['src/free-agent-pipeline.mjs'],
    protectedPaths: ['.github/workflows/ci.yml'],
    evidenceRequired: ['test output'],
  }});
  assert.ok(payload.promptQuality.score >= 80);
  assert.ok(payload.promptContract.constraints.length >= 8);
});

test('legacy test-first contract is scored and embedded, fatal defects block', () => {
  const payload = gatedUserPayload(agent, {contract: {
    id: 'greeting-label', title: 'Arabic greeting', objective: 'Return an Arabic greeting for ar.',
    allowedPaths: ['preview/greeting.mjs'], acceptance: ['greet("ar") returns مرحبا'], risk: 'low', searchTerms: ['Hello'],
  }});
  assert.equal(typeof payload.promptQuality.score, 'number');
  assert.throws(() => gatedUserPayload(agent, {contract: {
    id: 'x', title: 'x', objective: 'Use the paid premium API for this task please now.',
    allowedPaths: ['src/x.mjs'], acceptance: ['tests pass'], risk: 'low', searchTerms: [],
  }}), /prompt_contract_rejected/);
});

test('payloads without a contract pass through unchanged', () => {
  const user = {sources: [{sourceId: 'a'}]};
  assert.equal(gatedUserPayload(agent, user), user);
});
