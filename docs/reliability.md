# Reliability & evals

Owner rule: visible real progress on every open, judged by merged bot work —
not dashboard counters. This layer measures recorded evidence only; it grants
no authority, calls no model, and preserves governance, D1 read economy and
never-paid.

## What exists

- **Benchmark/eval suite** (`src/reliability.mjs:evaluateBenchmark`): fixed
  cases per task type (maintenance, research, benchmark, ci-repair, ui, docs,
  security). Success = terminal attempts reaching `handoff_ready`; a type
  needs ≥3 samples and ≥60% to pass, otherwise `failing` / `no_evidence`
  (never a fabricated pass). Offline runner:
  `node scripts/reliability-report.mjs [input.json] [--markdown]` with
  `{attempts, publications}` JSON (file or stdin).
- **Rejection taxonomy + learning memory**: every non-success outcome maps to
  one category (`capacity`, `qa_baseline`, `qa_candidate`, `qa_regression`,
  `review_rejected`, `scope_or_policy`, `stale_base`, `duplicate`,
  `invalid_output`, `no_effect`, `held`, `unknown`) with a fixed trusted
  lesson. `finishResearchShadow` upserts the lesson into
  `reliability_lessons` (migration `0027`, best-effort); the next
  `claimResearchShadowDetailed` recalls the top lessons for that task type
  (one bounded read) and appends them to `repairFeedback`, so they reach the
  test-author/implementer prompts. Lessons are fixed strings keyed by
  category — model output is never stored or replayed as instructions.
- **Visible progress changelog**: `bot_publications` (0027) is written by the
  trusted publish stage after merge + live `sourceSha` verification;
  `src/progress-data.mjs` seeds proven publications (#314/#324/#325) so the
  page is truthful before backfill. Surfaced at authenticated
  `/dashboard/progress` (EN/AR) and `/api/progress`.
- **Reliability metrics**: funnel (claimed → terminal → handoff_ready →
  merged/deployed), cycle-time median/p90, rejection distribution + top
  category, last activity/shipment age, and stall detection
  (`no_activity`, `no_recent_activity`, `stale_running`, `failure_streak`,
  `rejection_concentration`, `no_shipment_24h`).

## D1 economy & safety

Progress reads are three bounded queries (attempts ≤300, publications ≤50,
lessons ≤10) behind a 60s per-revision cache; missing 0027 tables read as
empty. Claim recall is one indexed `LIMIT 3` read; lesson recording is one
upsert on finish. Migration 0027 is additive/idempotent and quota-deferred
like the rest. No paid fallback is introduced anywhere.

## Gaps / next

- Historical publications before 0027 need backfill beyond the seed, or they
  appear only via office evidence.
- Attempts are sampled from director `plan` activity rows; director-assignment
  and queue outcomes are not yet folded into the funnel.
- Eval targets (60%, ≥3 samples) are a starting bar; raise per type once
  sample sizes grow, and add route/provider success slices.
