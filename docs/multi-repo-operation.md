# Multi-repo operation design

Goal: BADP develops the owner's existing projects —
`bmkamel/bmk-smart-erp` (BMK Nexus) and `bmkamel/ai-workplace`
(BMK Career Simulation) — through issues and PRs, with the same
governance as `bmk-badp`, cutting Lovable credits and metered sessions.

## Principles

- GitHub is the only channel: issue = task contract, PR = delivery,
  comments = coordination. No direct pushes to `main` in any repo.
- Code/docs/test fixes land on GitHub without Lovable credits. Lovable
  is reserved for managed database migrations and publishing, batched.
- Each repo keeps its own `docs/STATE.md` (or equivalent) as the single
  source of truth so parallel agents never redo or break finished work.
- Never-paid free routes, locked test-first verification, independent
  review, 2-of-6 quorum, protected paths, emergency pause per repo.

## Task flow

1. **Intake**: Baz/director opens an issue with goal, context,
   constraints, ≥3 acceptance criteria, allowed/protected paths,
   evidence required, stop conditions (professional prompt contract,
   gate ≥80 before any provider quota is spent).
2. **Claim**: a lane claims by comment; one task per branch
   (`badp/<issue>-<slug>`); files claimed by another task are off-limits.
3. **Implement**: skill pack for the role + contract; locked test red
   on base before implementation.
4. **Verify**: locked test green on candidate, full suite green,
   SHA-256 test digest unchanged, empty-env/network isolation.
5. **Review**: independent reviewer (different provider family than
   implementer/test author); rejection → repair loop with lessons
   recalled, bounded retries, then escalation with evidence.
6. **Merge**: auto-merge when BADP CI + repo checks green on exact
   head; workflow/protected-path changes stay owner-held.
7. **Publish**: Nexus/Career changes go live only via batched Lovable
   transfer + publish, or the repo's own deploy path where one exists.
   Database migrations only through the managed/approved route.
8. **Learn**: rejection taxonomy + lesson stored; publication recorded
   in `bot_publications` with repo, PR, merge SHA, ladder level.

## Repo-specific guardrails

- `bmk-smart-erp`: database on Lovable Cloud; migration 0060/0061
  security posture (revoked write RPCs, SELECT-only journal tables,
  RLS) must never regress; accounting invariants under locked tests.
- `ai-workplace`: brand is BMK Career Simulation; subscriptions stay
  off until completeness sign-off; legal/IP docs owner-approved only;
  standards content changes need source citations.
- Both: no secrets in code/chat/logs (names only), no `.env` commits,
  branch protection with required checks, auto-delete head branches.

## Permissions needed (owner, least-privilege)

- BADP GitHub App installed on both repos with contents/pull-requests/
  issues/actions write scoped per repo; workflows write only where the
  team must fix CI, otherwise owner-held.
- No administration permission on existing project repos.

## Pilot and metrics

Pilot by 2027-01-06: 10 tasks across both repos, ≥70% merged green,
zero protected-path violations, Lovable credits spent only on batched
publish/migrations. Weekly: publications per repo, funnel rates,
ladder level (`src/completion-metrics.mjs`), cost-replacement shares.
Task size grows only by ladder evidence, per repo.
