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

## Optional Unsloth specialist lane (evaluated 2026-12-19, gated)
Unsloth can serve production later, not now: LoRA/QLoRA fine-tuning of a
small open-weight model on BADP's own accepted/rejected candidate pairs
(contract + locked test -> patch that passed verify/review vs rejected),
exported to GGUF and served through the existing local-model route as a
specialist implementer. That attacks the real bottleneck (weak free-model
implementation quality) without paid quotas.
Gates before any work: (1) sustained bot publication proof first — this
lane must not distract from publish; (2) enough labelled candidate pairs
from the production pipeline to train/evaluate honestly; (3) a GPU host
(owner machine or free notebook) — GitHub standard runners are CPU-only
and cannot train; (4) held-out evaluation beating the current local model
on locked-test pass rate before it joins rotation.
Licence caution: Unsloth core package is Apache-2.0; Studio UI and CLI
components are AGPL-3.0. Use only the Apache-2.0 core library as an
offline training tool; do not bundle Studio/CLI into BADP or a sold
product without AGPL compliance review. The base model's own licence
also governs the fine-tuned weights and GGUF redistribution.

## Verify-repair loop (team #199/#200 evidence)
Runs #199/#200: implement proposed, but office/development candidates failed
independent verification (review reject: independent verification failed) and
chat died on candidate_find_not_unique. Root causes: (1) implement guidance
said anchor appends on final lines, but excerpts never showed file endings,
so models invented repeated anchors; (2) no feedback path from verify back
to the implementer inside a cycle — a wrong candidate wasted the whole
cycle and one of only 3 claim attempts; (3) the 3-attempt cap on an
unchanged base deadlocks the catalog head task forever when publish=0.
Fix: exact unique appendAnchors supplied in the implement payload,
deterministic EOF repair of repeated append anchors, an isolated targeted
locked-test self-check (fresh network namespace, dropped privileges, empty
environment; parent keys never inherited) with up to two implementer repair
turns, and a bounded 12-attempt cap for catalog tasks. Independent offline
verification (full suite) and independent review remain the only
publication evidence; self-check evidence is never published.
