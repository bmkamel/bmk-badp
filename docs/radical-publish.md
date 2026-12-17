# Radical publish fix (2026-12-17)

## Evidence
Team #177: propose 12 → verify 4 → review 4 → publish 0. Three reviews
stopped `free_capacity_exhausted`, one rejected. No bot PR merged after
#325 (2026-12-16). Prior pacing/reserve fixes (#392/#393/#400/#414/#460)
did not produce a publication.

## Root cause
12 parallel lanes each run propose+implement+review against ONE shared
daily free budget. `productionGate`/`adaptiveLaneCount` existed but were
never wired into the fixed 12-lane matrix. Implement and review shared
`critical` (ceiling 1.0), so implement burned the reserve before review,
the last stage. Keyless/local rescue sat behind three cloud routes.

## Radical solution (this PR, code)
1. **Lanes fit capacity**: `MAX_PUBLISH_LANES=3`, shrinking 3→2→1 as the
   day is spent. `lanePlan()` rotates a 3-lane window daily (smallest
   publishable lanes first) so all lanes get turns across days.
2. **Review reserve first**: priority split — `review` ceiling 1.0,
   `implement` capped 0.65. Implement can never burn review's last 35%.
3. **Keyless/local review actually first**: `orderForReview` puts
   keyless+local before keyed cloud; independence filtering unchanged.
4. Propose stops at 60% spent (was 85%).

Governance unchanged: locked test-first, independent reviewer distinct
family/provider, quorum 2/6, protected paths, pause, never-paid.

## Workflow patch (apply via browser/BADP App; Muse app lacks Workflows)
In `.github/workflows/free-agent-team.yml` research-lanes:
- `max-parallel: 12` → `max-parallel: 3`
- matrix lane list → dynamic from guard output `lanes` (JSON), or interim
  fixed `[ui, roster, roles]` rotating weekly.
Guard job: add output `lanes` from `lanePlan(spentRatio)`; spentRatio from
D1 budget read (fail-open 0 → 3 lanes).

## Update 2026-12-17 (code-level lane admission, no workflow edit)
PR #461 merged the code above at 21:05 Dubai but left
`free-agent-team.yml` at `max-parallel: 12` with the fixed 12-lane matrix,
so `MAX_PUBLISH_LANES=3` stayed inert: the next run still fans out 12
lanes and starves review. The workflow patch needs owner/browser Workflows
access (BADP/Muse apps lack it), so it cannot self-apply and publication
stayed 0.

Radical, self-applicable fix (this branch, code only — no workflow file
touched, so no workflow-change gate): `laneAdmitted()` in
`src/radical-publish.mjs`, called at the top of `propose` in
`scripts/free-agent-shadow.mjs`. Only today's day-rotated planned lanes
(`lanePlan(0).lanes`, MAX_PUBLISH_LANES) proceed; the other 9 lanes stand
down with `status=stopped reason=not_in_lane_plan` before any model call
or D1 read. Every later job gates on propose `ready=true`, so the chain
stops cheaply (unlimited public-repo Actions minutes absorb the stood-down
jobs). Review now runs with full budget end-to-end. Governance unchanged.
The `max-parallel: 12 → 3` matrix patch remains a valid later optimization
(fewer spawned jobs) but is no longer required for publication to fit.
