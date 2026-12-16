// Completion-program metrics: task-size ladder, promotion gates, and
// cost-replacement accounting. Pure and deterministic; no I/O, no network.
// Governance is unchanged: locked test-first verification, independent
// review, 2-of-6 quorum, protected paths, emergency pause, never-paid
// free routes. Metrics only decide how big a task the team may claim next.

export const LADDER = Object.freeze([
  { level: 0, name: "micro-fix", maxFiles: 2, maxPatchBytes: 4096, example: "a11y/contrast/copy fix in one preview file" },
  { level: 1, name: "small-feature", maxFiles: 4, maxPatchBytes: 9216, example: "one UI component + its locked test" },
  { level: 2, name: "multi-file-feature", maxFiles: 8, maxPatchBytes: 24576, example: "API route + UI + migration + tests" },
  { level: 3, name: "module", maxFiles: 16, maxPatchBytes: 65536, example: "complete CRUD module with authz and acceptance tests" },
  { level: 4, name: "app-iteration", maxFiles: 32, maxPatchBytes: 131072, example: "one milestone of a factory project, preview-accepted" },
]);

// Promotion requires evidence, never self-claims: at least `minSamples`
// independently verified publications at the current level with success
// rate >= `minRate`, and zero governance violations in the window.
export function evaluateLadder(samples, { minSamples = 10, minRate = 0.7 } = {}) {
  const byLevel = new Map();
  for (const s of samples || []) {
    if (!s || !Number.isInteger(s.level)) continue;
    const row = byLevel.get(s.level) || { level: s.level, total: 0, published: 0, violations: 0 };
    row.total += 1;
    if (s.published && s.independentlyVerified) row.published += 1;
    if (s.governanceViolation) row.violations += 1;
    byLevel.set(s.level, row);
  }
  let allowedLevel = 0;
  const report = [];
  for (const rung of LADDER) {
    const row = byLevel.get(rung.level) || { level: rung.level, total: 0, published: 0, violations: 0 };
    const rate = row.total ? row.published / row.total : 0;
    const promoted = row.total >= minSamples && rate >= minRate && row.violations === 0;
    report.push({ ...row, name: rung.name, rate, promoted });
    if (promoted && rung.level === allowedLevel) allowedLevel = Math.min(rung.level + 1, LADDER.length - 1);
    else if (!promoted) break;
  }
  return { allowedLevel, report };
}

export function claimAllowed(level, allowedLevel) {
  return Number.isInteger(level) && level >= 0 && level <= allowedLevel && level < LADDER.length;
}

// Cost replacement: count work delivered by BADP that would otherwise have
// consumed Lovable credits or metered Codex/Claude sessions. Targets are
// shares, so they stay meaningful as volume grows.
export const COST_TARGETS = Object.freeze([
  { by: "2026-12-30", lovableShareReplaced: 0.5, meteredShareReplaced: 0.3 },
  { by: "2027-01-27", lovableShareReplaced: 0.8, meteredShareReplaced: 0.6 },
  { by: "2027-02-24", lovableShareReplaced: 1.0, meteredShareReplaced: 0.85 },
]);

export function costReplacement({ badpPublished = 0, lovableTasks = 0, meteredSessions = 0 } = {}) {
  const total = badpPublished + lovableTasks + meteredSessions;
  return {
    total,
    badpShare: total ? badpPublished / total : 0,
    lovableShare: total ? lovableTasks / total : 0,
    meteredShare: total ? meteredSessions / total : 0,
  };
}
