import test from 'node:test';
import assert from 'node:assert/strict';
import {governLanes} from '../src/quota-governor.mjs';

test('runs the full target width when budget is ample', () => {
  const g = governLanes({targetLanes: 10, perLaneCalls: 2, reserveRatio: 0,
    budgets: [{provider: 'cerebras', remaining: 100}, {provider: 'groq', remaining: 100}]});
  assert.equal(g.lanes, 10);
  assert.equal(g.throttled, false);
  assert.equal(g.reason, 'full_width');
  assert.equal(g.assignments.length, 10);
});

test('throttles to the highest fundable width and flags it', () => {
  // reserve 0, 2 calls/lane: cerebras 6->3 lanes, groq 2->1 lane => capacity 4.
  const g = governLanes({targetLanes: 10, perLaneCalls: 2, reserveRatio: 0,
    budgets: [{provider: 'cerebras', remaining: 6}, {provider: 'groq', remaining: 2}]});
  assert.equal(g.lanes, 4);
  assert.equal(g.throttled, true);
  assert.equal(g.reason, 'budget_limited');
});

test('degrades to research-only (zero lanes) when no free budget remains', () => {
  const g = governLanes({targetLanes: 10, perLaneCalls: 2, reserveRatio: 0.1,
    budgets: [{provider: 'cerebras', remaining: 1}, {provider: 'groq', remaining: 0}]});
  assert.equal(g.lanes, 0);
  assert.equal(g.throttled, true);
  assert.equal(g.reason, 'no_free_budget');
});

test('keeps a reserve so a tick never fully drains a provider', () => {
  // remaining 10, reserve 0.1 => usable 9, 3 calls/lane => 3 lanes (not 3.33).
  const g = governLanes({targetLanes: 10, perLaneCalls: 3, reserveRatio: 0.1,
    budgets: [{provider: 'cerebras', remaining: 10}]});
  assert.equal(g.lanes, 3);
});

test('spreads load across providers, most-available first', () => {
  const g = governLanes({targetLanes: 3, perLaneCalls: 1, reserveRatio: 0,
    budgets: [{provider: 'groq', remaining: 1}, {provider: 'cerebras', remaining: 2}]});
  // capacity 3: cerebras 2, groq 1; greedy most-available-first takes the
  // richer provider until budgets even out, never over-committing either.
  assert.deepEqual(g.assignments, ['cerebras', 'cerebras', 'groq']);
  assert.equal(g.lanes, 3);
  assert.equal(g.assignments.filter(p => p === 'cerebras').length, 2);
  assert.equal(g.assignments.filter(p => p === 'groq').length, 1);
});

test('handles a zero target and ignores malformed budget rows', () => {
  assert.equal(governLanes({targetLanes: 0, budgets: [{provider: 'x', remaining: 100}]}).reason, 'target_zero');
  const g = governLanes({targetLanes: 5, perLaneCalls: 1, reserveRatio: 0,
    budgets: [{provider: '', remaining: 100}, {remaining: 50}, {provider: 'ok', remaining: 3}]});
  assert.equal(g.lanes, 3);
  assert.ok(g.assignments.every(p => p === 'ok'));
});
