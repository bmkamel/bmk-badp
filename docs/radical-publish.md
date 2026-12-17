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
