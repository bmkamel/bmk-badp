# D1 final read economy

Free tier: 5,000,000 rows read/day. Exhausted 2026-12-15 by office polling
scans + per-stage re-reads across 12 lanes. Permanent fix target:
**< 1,000,000 rows/day at full production** (6 tasks/hr, 12 lanes, 24h),
i.e. 20% of the limit, so quota stalls cannot recur from normal operation.

## Audit (read paths, before → after)

| Path | Before | After |
|---|---|---|
| Office `/api/office` | 12 queries, limits summing ~970 rows, 60s cache → up to ~1.4M/day if open 24h | limits capped ~370 rows, 300s cache + stale serving → ~107k/day |
| Director | COUNT/GROUP BY scans per cycle over assignments/activity | indexed (0026+0028) + `d1_counters` single-row reads, pacing budget 180k/day |
| Lanes (12 × stages) | each process re-read roles/control/budget per model call, 60s cache | 10-min reference cache + snapshot handoff between stages, budget 420k/day |
| Queue | owner/status polls | composite indexes, budget 120k/day |
| Auth | point reads, but starved when quota died | essential reserve: never paced, budget 20k/day |
| Chat | 30s poll while open, group-by state | owner/state indexes, budget 50k/day |
| Publish | gate rechecks | essential reserve, budget 60k/day |

## Math (estimateDailyReads, full production)

- office: 288 refreshes × 370 rows = 106,560
- director: 144 cycles × 900 = 129,600
- lanes: 288 runs × 1,200 = 345,600
- queue: 1,440 polls × 60 = 86,400
- auth 5,000 + chat 30,000 + publish 40,000
- **Total ≈ 743k rows/day < 1M target < 5M limit (6.7× headroom)**

## Mechanisms

- `src/d1-read-budget.mjs`: stage budgets summing ≤ target, quota-aware
  pacing (nonessential reads defer when ahead of the day curve, long
  before exhaustion), essential auth/publish reserve, row metering/logging,
  reference-data snapshots.
- `db/0028_d1_final_economy.sql`: `d1_counters` (replaces COUNT scans) +
  indexes for every remaining ordered/filtered path. Additive, idempotent,
  in the deploy migration list, quota-deferred like 0026.
- Office cache 60s → 300s with capped limits and stale serving.
- Lane reference cache 60s → 600s.

## Rules going forward

- New read paths declare a stage budget; budget total must stay ≤ 1M
  (test-enforced).
- No unbounded SELECT: every query has LIMIT or a point/index lookup.
- Counters over COUNT(*); snapshots over re-reads; stale over hammering.
