# Publish production fix

Evidence (2026-12-16 evening): team run #95 succeeded across 72 lanes yet
publish produced 0; funnel showed reviewer verdict `reject` and
`free_capacity_exhausted`. No bot PR after #325 despite #387/#391.

Root causes in code:
1. Capacity had no pacing or reserve. Every stage (research, advice,
   test-author, implement, review) drew from the same daily per-route cap
   (`src/free-model-budget.mjs`), so dozens of lanes burned routes early and
   the implement/review stages that create a handoff starved by evening.
   Token caps bind first (e.g. Groq 160k/day at fraction 0.8, ~8k estimated
   tokens per call).
2. One independent reviewer's reject killed a candidate that had already
   passed locked test-first verification; there was no second reviewer or
   repair loop inside the run, so publish received no handoff.

Fix:
- `capacityCeiling`: standard work may spend only a growing slice of each
  route's daily cap (25% at 00 UTC to 60% by 23 UTC); critical work
  (implement/review) keeps the full cap including the untouched reserve.
  Priority flows pipeline role -> rotation -> admission reserve.
- Reviewer repair loop: on reject of a verified candidate, a second
  independent reviewer (different route) re-judges with first reasons as
  data. Its approve can publish through the existing quorum/publisher gate;
  a second reject stays retryable with lessons. Capacity failure on the
  second review keeps the first reject.

Governance unchanged: locked test red/green, whole suite, independent
review, 2-of-6 quorum, protected paths, pause, never-paid, D1 economy.
