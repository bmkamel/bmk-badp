# BADP — BMK Autonomous Development Platform

> **Start here:** [docs/STATE.md](docs/STATE.md) is the single source of truth for
> current status, proven vs unproven claims, guardrails, and how external AI
> reviewers/agents must work in this repo. Read it before planning or changing anything.
> Last updated: **2026-12-15**.

BADP is an autonomous AI development company in a repository: an embedded AI team
researches, proposes, implements, independently verifies, approves by quorum,
merges, deploys, and repairs its own CI — at zero added model cost, using free
provider routes plus a local model fallback, with **no paid fallback ever**.

- **Live:** https://badp.bmknexus.com (GitHub sign-in; canonical auth origin)
- **Repository:** public and hardened (branch protection on `main`, secret scanning
  + push protection, CodeQL, Dependabot, fork-PR workflow approval required)
- **Owner:** Bassem (bmkamel). Owner direction: the team must actually develop the
  platform autonomously and visibly grow; the virtual office is secondary — judge
  by autonomously published tasks and merged improvements, not dashboard counters.

## Vision

Like a climbing plant: a seed that grows fast, finds its own path, and climbs —
learning from similar programs, open-source repositories, and its own
plugins/extensions, with correct automated verification and no human prompting
in the loop. Free or near-free: many free quotas plus local AI exchanging work so
no single quota stalls development; the whole team working in parallel like a beehive.

## How the autonomous loop works

1. **Director** (every 10 min): research cycle over allowlisted public sources,
   gap ranking, qualification baselines, HR staffing evaluation.
2. **12 research lanes** (max 10 parallel), chained after director runs and on
   their own schedule: claim a research gap or a generated maintenance contract
   (work supply never empties), propose, preflight a locked test that must fail
   on base, implement, verify, independent review.
3. **Publication gate**: only `handoff_ready` candidates enter the trusted publish
   stage (no model-provider keys, no executing model code): PR → BADP CI →
   quorum of 2 distinct approvers → merge → deploy → live `sourceSha` check →
   next cycle starts on its own.
4. **Self-healing CI**: the maintenance-engineer repair lane diagnoses CI
   failures and proposes smallest-fix PRs; never merges red.

## Status (2026-12-15)

- First bot research publication proven: PR #314 opened and merged by bots,
  preview deploy succeeded. A clean two-consecutive-autonomous-tasks proof
  (no human dispatch/merge in between) is **not yet complete** — see STATE.md.
- 16 essential roles (28 retired-merged), 6 approvers (quorum 2), 4 publishers,
  HR manager hires only on demonstrated need.
- 14 free model routes + local Qwen fallback, automatic failover on quota.
- D1 read economy merged; daily free read quota resets 00:00 UTC.

## Guardrails — do not break

Protected paths, SHA-locked tests, implementer/verifier/approver independence,
approval quorum, emergency pause (`BADP_ENGINEERING_PAUSED`), no paid fallback,
one key per provider, generator-driven upload manifest, quota-deferred additive
D1 migrations. Full list in [docs/STATE.md](docs/STATE.md#guardrails--do-not-break).

## Docs map

- [docs/STATE.md](docs/STATE.md) — current state, evidence, roadmap, external-AI rules
- [docs/MASTER_BLUEPRINT.md](docs/MASTER_BLUEPRINT.md) — foundational architecture
- [docs/free-agent-team.md](docs/free-agent-team.md) — lanes, verifier, beehive, routes
- [docs/company-operating-model.md](docs/company-operating-model.md) — roster, quorum, HR
- [docs/self-healing-ci.md](docs/self-healing-ci.md) — repair lane runbook
- [docs/operating-charter.md](docs/operating-charter.md) — short runtime policy
