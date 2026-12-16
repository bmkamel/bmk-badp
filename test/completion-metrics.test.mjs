import test from "node:test";
import assert from "node:assert/strict";
import { LADDER, evaluateLadder, claimAllowed, costReplacement, COST_TARGETS } from "../src/completion-metrics.mjs";

const ok = (level, n) => Array.from({ length: n }, () => ({ level, published: true, independentlyVerified: true }));

test("ladder starts at micro-fix with no evidence", () => {
  assert.equal(evaluateLadder([]).allowedLevel, 0);
  assert.equal(claimAllowed(0, 0), true);
  assert.equal(claimAllowed(1, 0), false);
});

test("promotion needs samples, rate, independent verification", () => {
  assert.equal(evaluateLadder(ok(0, 9)).allowedLevel, 0);
  assert.equal(evaluateLadder(ok(0, 10)).allowedLevel, 1);
  const selfClaimed = Array.from({ length: 20 }, () => ({ level: 0, published: true, independentlyVerified: false }));
  assert.equal(evaluateLadder(selfClaimed).allowedLevel, 0);
});

test("governance violation blocks promotion", () => {
  const samples = [...ok(0, 10), { level: 0, published: true, independentlyVerified: true, governanceViolation: true }];
  assert.equal(evaluateLadder(samples).allowedLevel, 0);
});

test("levels promote in order only", () => {
  assert.equal(evaluateLadder([...ok(0, 10), ...ok(1, 10)]).allowedLevel, 2);
  assert.equal(evaluateLadder(ok(2, 20)).allowedLevel, 0);
  assert.equal(LADDER.length, 5);
});

test("cost replacement shares sum to one", () => {
  const r = costReplacement({ badpPublished: 8, lovableTasks: 1, meteredSessions: 1 });
  assert.equal(r.badpShare, 0.8);
  assert.ok(Math.abs(r.badpShare + r.lovableShare + r.meteredShare - 1) < 1e-9);
  assert.equal(COST_TARGETS.at(-1).lovableShareReplaced, 1.0);
});
