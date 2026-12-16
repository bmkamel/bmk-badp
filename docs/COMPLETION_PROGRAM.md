# BADP completion program

Owner directive (2026-12-16): the platform must actually complete,
periodically and visibly, even if Baz develops directly alongside the
embedded team, so BADP can develop the owner's projects and cut Lovable,
Codex and Claude cost. Progress is judged only by autonomously published
tasks and merged improvements — never dashboard counters.

Governance is never weakened to hit a date: locked test-first
verification (red on base, green on candidate, full suite), independent
review, 2-of-6 quorum, protected paths, emergency pause
(`BADP_ENGINEERING_PAUSED`), least privilege, never-paid free routes,
D1 read economy (<1M rows/day at full production).

## Where we honestly are (2026-12-16)

- Proven: two consecutive autonomous tasks published/merged/deployed
  (#324, #325) plus a self-started next cycle; explicit dispatch chain
  and self-wake; auto-merge of green PRs; skills, professional prompt
  contracts, reliability/evals, new-project factory core merged.
- Not yet proven: sustained daily autonomous production after #325
  (funnel/capacity fixes #387–#393 landed 2026-12-16 evening; proof is
  bot publications per day from 2026-12-17), factory live repo creation,
  multi-repo operation, task sizes above small-feature.

## Milestones (dated, evidence-gated)

| By | Milestone | Definition of done (evidence) |
|---|---|---|
| 2026-12-23 | Sustained production | ≥1 bot-authored PR merged/day for 5 of 7 days, funnel `BADP_FUNNEL` lines show publish > 0, no human dispatch |
| 2026-12-30 | Factory live, first project | Owner-approved throwaway project created by factory, preview deployed, acceptance green, then deleted/archived by owner decision |
| 2027-01-06 | Multi-repo pilot | 10 tasks on `bmk-smart-erp` + `ai-workplace` via issues→PRs, ≥70% merged green, zero protected-path violations |
| 2027-01-13 | Task-size level 2 | Ladder promotion evidence: ≥10 independently verified level-1 publications at ≥70% (`src/completion-metrics.mjs`) |
| 2027-01-27 | Cost replacement 80/60 | ≥80% of new-project build tasks and ≥60% of coding sessions done by BADP, measured by `costReplacement()` over merged work |
| 2027-02-24 | Default builder | New projects start in factory by default; Lovable only for legacy publish/migrations; metered agents only for escalation after two free-route failures |

A milestone that misses its evidence bar slips; it is never declared done
on counters, role counts, or scheduled runs.

## Capability definition of done

- **Autonomous production**: bot publications/day, funnel stage counts,
  cycle-time median/p90, rejection taxonomy — from `bot_publications`
  and progress page, reviewed weekly.
- **Skills/prompts**: prompt scores and proficiency evidence persisted
  in D1 and shown on progress page; planner emits context + ≥3
  acceptance criteria; full 80-point prompt gate enforced.
- **Factory**: goal → spec → scaffold → repo (owner-approved) →
  preview → acceptance → iterative lane milestones, all gated.
- **Multi-repo**: see `docs/multi-repo-operation.md`.
- **Reliability**: benchmark pass per task type (≥3 samples, ≥60%),
  lessons recalled into repair feedback, stall detection <30 min.

## Factory live path — first real project readiness

Dry-run executed 2026-12-16 (clinic bookings goal, EN/AR): features
health/auth/dashboard/search/i18n inferred, 14 scaffold files, 5 lane
contracts, `acceptanceOk=true`, repo creation `mode=dry-run`,
`reason=dry_run_plan_only_no_repo_created`. The plan is reviewable and
safe; nothing was created.

Gaps before approved creation, in order:

1. Owner grants BADP GitHub App (**BMK BADP Engineering**)
   `Administration: write` + `Contents: write`; each new repo added to
   the installation. This is the one platform action only the owner can do.
2. Recorded owner approval per project (goal, name, visibility private
   by default) checked by `evaluateRepoCreation`.
3. Per-project owner-provisioned secrets, names only in chat:
   `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, D1 binding,
   optional `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET`.
4. Director wiring + D1 state for factory projects (not yet live).
5. Model-enriched spec (deterministic spec stays fallback), full OAuth
   flow instead of provisioning contract, CRUD beyond generic `items`,
   exact `wrangler` version pin.

## Cost-replacement targets

See `COST_TARGETS` in `src/completion-metrics.mjs`: Lovable share
replaced 50% by 2026-12-30, 80% by 2027-01-27, 100% for new projects by
2027-02-24; metered Codex/Claude share replaced 30/60/85% on the same
dates. Baz developing directly alongside the team counts as escalation,
not failure — the target is that routine work no longer needs it.

## Weekly cadence

Every week: publish bot-publication count, funnel rates, ladder level,
cost-replacement shares, and the next milestone's evidence gap. Fix the
single biggest funnel leak first; never add roles or counters instead.
