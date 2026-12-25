# New project first (owner correction 2026-12-25)

Primary target: BADP creates/develops a NEW project (src/new-project.mjs + existing src/project-factory/*): idea intake, public-source research, blueprint, gated private repo creation, scaffold, autonomous build under locked tests/independent review/quorum/CI gates, evidence dashboard. Free-first, isolated, no public repo or spending without owner approval. Candidates ranked for owner choice: 1) Invoice Chaser AR/EN (value 8, feasibility 9), 2) Tender Watch Gulf (8/7), 3) Owner Manual Assistant (6/8). Repo creation blocked dry-run until owner grants BMK BADP Engineering Administration:write + Contents:write and adds the new repo to the installation.

---

# Multi-project development (owner order 2026-12-25)

BADP develops itself autonomously and, in gated phases, the private
`bmkamel/ai-workplace` (CareerSimulation) and `bmkamel/bmk-smart-erp` (Nexus).

## Architecture
- Registry: `src/multi-project.mjs` — one entry per project (repo, visibility,
  mode, expansion freeze, GitHub App installation state, gates, quota share).
- Isolation: every task/evidence/quota slice carries exactly one project id;
  `validateIntake` rejects cross-project repo references (`cross_project_leakage`)
  and `projectEvidence` excludes foreign rows from totals.
- Least privilege: read-only pilot = contents/pull_requests/issues/actions read.
  One-PR proof adds contents+pull_requests write on that single repo only —
  never workflows, administration, or secrets. Autonomous mode only after proof.
- Freeze respected: both product repos are closure-before-expansion; intake
  refuses `new_feature`/`new_stage` while frozen, allows closure/test/security/docs.
- Gates per project: locked test red on base, independent review, quorum 2,
  CI green on exact head; owner merges product-repo PRs until proof completes.
- Free quota: fixed shares (BADP 50%, each product 25%), borrow idle only,
  no paid fallback, unknown spend conservative.
- Evidence dashboard: progress page/API multi-project section (mode, freeze,
  merged/blocked per project, owner grants still needed).

## Pilot sequence
1. Read-only pilot (needs owner grant): install BMK BADP Engineering GitHub App
   on each private repo separately; BADP reads issues/PRs/CI/state, proposes
   closure tasks, writes nothing.
2. One real bot PR proof per repo (needs owner permission upgrade): one bounded
   closure fix through locked test + independent review + CI green; owner merges.
3. Autonomous lanes per repo only after proof + sustained evidence.

## Blockers needing owner
- GitHub App installation on `bmkamel/ai-workplace` and on `bmkamel/bmk-smart-erp`
  (owner-only; agent cannot grant itself access to private repos).
- Permission upgrade for the one-PR proof phase on each repo.
- Until then: pilot is designed and dashboard-visible, not live on those repos.
