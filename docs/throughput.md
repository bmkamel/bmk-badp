# Throughput audit and ceilings (2026-12-16)

Owner direction: beehive production 24h, no idle team, real merged output.

## Measured funnel (2026-12-16, Dubai)
- Bot publications: #324 08:55, #325 11:16 (clean proof complete).
- Stall 11:17-14:10 was the broken workflow_run chain + dropped GitHub cron,
  fixed by explicit dispatch (#326) and self-wake (#329/#334/#335).
- After restart: Director #102/#103 success, Free Agent Team #77/#78 success,
  #79 in progress within ~25 minutes. Execution is not the bottleneck;
  admission ceilings and dispatch cadence were.

## Bottlenecks found and raised in this PR
| Ceiling | Before | After | Why safe |
|---|---|---|---|
| Director hourly release cap | 3/hr | 6/hr | Publish gate still serializes; locked tests, quorum, independence unchanged. Provider admission caps (~8k req/day at fraction 0.8 across routes) are far above 6 tasks/hr. |
| Team dispatch cooldown | 20 min | 5 min | Active-run guard still prevents pile-up; team runs take ~2-6 min. |
| Self-wake stale threshold | 30 min | 15 min | Dedup by active/recent runs; pause respected. |
| Candidate size | 6 patches / 6KB changed | 8 patches / 9KB changed | Same low-risk paths, protected set, locked-test-first verification, size still bounded. |
| Maintenance supply | 12 lanes x 8 themes = 96/round | 12 x 12 = 144/round | Fixed trusted theme catalog; candidate supply never empty. |

## Remaining wiring (workflow patch)
- free-agent-team max-parallel 10 -> 12 so all lanes run at once
  (docs/throughput-workflows.patch; needs workflow-permission route).
- Self-wake Worker STALE_MINUTES 30 -> 15 to match staleSec default.

## Preserved
Locked tests fail-on-base/pass-on-candidate, independent reviewer, 2-of-6
approver quorum, publisher pool, protected paths, D1 read economy,
never-paid provider admission, emergency pause.
