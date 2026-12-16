# Funnel production fix (2026-12-16)

Evidence: Free Agent Team #89 propose 12 -> preflight 3 -> implement 3 ->
verify 1 -> review 1 -> publish 0. #91 propose 12 -> preflight 5 ->
implement 5 -> verify 3 -> review 3 -> publish 0. No bot PR merged after
#325 (11:16 Dubai).

Root causes fixed:
- Any non-capacity failure was classified `held`, which permanently blocks
  the gap on that base (tryClaim excludes held failures forever). Model,
  provider, validation and prompt-contract failures now retry after a
  5-minute cooldown, capped at 6 attempts per base. Safety/provenance
  failures (secret, pause, role withdrawn, provenance) stay held.
- A reviewer rejection after accepted verification also became `held` via
  qaFailureOutcome; it is now `retryable_qa_candidate` with lessons recalled.
- Implement stage omitted the local fallback route that propose had.
- Every stage now logs one `BADP_FUNNEL` JSON line (lane, stage, status,
  reason, contract, accepted, verdict, handoff) for funnel visibility.

Governance unchanged: locked test red/green, whole suite, independent
review, quorum, protected paths, pause, never-paid routes, publish gate.

Remaining: verify self-wake dispatch after idle (no team run after #91
16:47 Dubai despite 15-minute stale threshold) from Worker logs; workflow
cron/dispatch changes need the signed-in browser route.
