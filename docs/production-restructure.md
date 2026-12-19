# BADP production restructure (2026-12-19, owner order)

## Diagnosis (evidence)
Publish=0 since bot PR #325 was not infrastructure: workflows ran, pause was
off, capacity existed. Candidates died before publish: vague maintenance /
research contracts asked weak free models to invent a feature, write its
locked test, and implement it across separate jobs. Locked tests failed as
`invalid_red_test` (import/syntax errors, not assertions), surviving
candidates were marker-only no-ops rejected at review, and the legacy
engineering queue intake was paused. Shadow naming hid that the lane
pipeline already contained a real publish stage.

## Single production pipeline
Director/self-wake -> team guard (3 lanes, capacity reserve) -> per lane:
claim concrete catalog task -> deterministic locked behaviour test ->
preflight red-by-assertion on base (offline, no credentials) -> AI
implementer (exact spec, locked test in prompt) -> offline verify
(red base / green candidate / full suite / value gate) -> independent AI
reviewer (different provider+family, second reviewer on reject) ->
publish job (no model keys): BADP App PR -> CI on exact head -> squash
merge -> deploy -> live sourceSha verify -> next director cycle.

## What changed
- `src/production-tasks.mjs`: 24 concrete substantive tasks (2 per lane)
  from real lane-file gaps: bilingual labels, summaries, unverified-state
  handling. Exact signature + semantics + deterministic locked test each.
  A task is done when its export exists, so the catalog self-advances
  after every merged bot PR; vague maintenance is fallback only.
- Locked tests are never model-written for catalog tasks: namespace import
  + typeof assertion makes a missing export an assertion failure, killing
  the `invalid_red_test` class. Verified: all 24 tests red-by-assertion
  on the pre-restructure base.
- Advisor model calls skipped for catalog tasks; budget reserved for
  implement + independent review end-to-end.
- Lane order smallest/most publishable first.

## Preserved governance
Emergency pause (variable + D1), least privilege (publish job has no model
keys and executes no model code), protected paths, low-risk paths only,
independent review, quorum records, free routes only, no paid fallback,
value gate against no-ops/trivial themes.

## Proof standard (unchanged)
Success = bot-authored PR merged + deployed without human dispatch/merge,
then sustained daily publication. Cycles/counters are not production.
