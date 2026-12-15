import test from 'node:test';
import assert from 'node:assert/strict';
import {planBeehive, canMergeNow} from '../src/beehive-scheduler.mjs';

const cand = (id, files, priority = 0, kind = 'dashboard') => ({id, files, priority, kind});

test('admits only file-disjoint lanes up to the width cap', () => {
  const {lanes, deferred} = planBeehive({
    laneWidth: 3,
    providers: ['cerebras', 'groq', 'workers-ai'],
    candidates: [
      cand('a', ['preview/chat.mjs']),
      cand('b', ['public/style.css']),
      cand('c', ['preview/chat.mjs', 'docs/x.md']), // collides with a
      cand('d', ['docs/y.md']),
    ],
  });
  assert.deepEqual(lanes.map(l => l.id), ['a', 'b', 'd']);
  assert.equal(deferred.find(d => d.id === 'c').reason, 'surface_collision');
});

test('spreads providers round-robin across lanes', () => {
  const {lanes} = planBeehive({
    laneWidth: 4,
    providers: ['cerebras', 'groq'],
    candidates: [cand('a', ['f1']), cand('b', ['f2']), cand('c', ['f3'])],
  });
  assert.deepEqual(lanes.map(l => l.provider), ['cerebras', 'groq', 'cerebras']);
});

test('enforces the concurrency cap and defers the overflow', () => {
  const {lanes, deferred} = planBeehive({
    laneWidth: 2,
    providers: ['cerebras'],
    candidates: [cand('a', ['f1']), cand('b', ['f2']), cand('c', ['f3'])],
  });
  assert.equal(lanes.length, 2);
  assert.equal(deferred.find(d => d.id === 'c').reason, 'lane_cap_reached');
});

test('defers a candidate whose surface is already locked by in-flight work', () => {
  const {lanes, deferred} = planBeehive({
    laneWidth: 3,
    providers: ['cerebras'],
    lockedFiles: ['preview/chat.mjs'],
    candidates: [cand('a', ['preview/chat.mjs']), cand('b', ['public/x.css'])],
  });
  assert.deepEqual(lanes.map(l => l.id), ['b']);
  assert.equal(deferred.find(d => d.id === 'a').reason, 'surface_locked');
});

test('orders by priority then input order', () => {
  const {lanes} = planBeehive({
    laneWidth: 2,
    providers: ['p'],
    candidates: [cand('low', ['f1'], 1), cand('high', ['f2'], 5), cand('mid', ['f3'], 1)],
  });
  assert.deepEqual(lanes.map(l => l.id), ['high', 'low']);
});

test('defers candidates with no usable file surface or duplicate ids', () => {
  const {lanes, deferred} = planBeehive({
    laneWidth: 3,
    providers: ['p'],
    candidates: [cand('a', []), cand('b', ['f']), cand('b', ['g']), {kind: 'x', files: ['h']}],
  });
  assert.deepEqual(lanes.map(l => l.id), ['b']);
  assert.equal(deferred.find(d => d.id === 'a').reason, 'no_file_surface');
  assert.equal(deferred.filter(d => d.id === 'b').length, 1);
  assert.ok(deferred.some(d => d.id === null && d.reason === 'invalid_or_duplicate_id'));
});

test('clamps an invalid lane width to a single lane', () => {
  const {lanes} = planBeehive({laneWidth: 0, providers: ['p'], candidates: [cand('a', ['f1']), cand('b', ['f2'])]});
  assert.equal(lanes.length, 1);
});

test('merge admission serializes overlapping surfaces only', () => {
  assert.equal(canMergeNow({files: ['a.mjs'], mergingFiles: ['b.mjs']}), true);
  assert.equal(canMergeNow({files: ['a.mjs'], mergingFiles: ['a.mjs']}), false);
  assert.equal(canMergeNow({files: [], mergingFiles: []}), false);
});
