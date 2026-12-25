-- D1 rows-read fix (2026-12-25): Cloudflare showed badp-engine-r1 at
-- ~4.07M rows read/24h against the 5M free daily cap, ~86% from three
-- agent_activity statements. The existing claim index
-- (role_id, phase, route, task, ...) cannot seek route/task when phase is
-- absent, so the per-claim count(*) scanned every company-director row
-- (~9k rows per insert). These additive, idempotent indexes match the
-- actual predicate shapes; no data is deleted or rewritten.
-- Claim count / conflict / finish lookups: role + route + task first.
CREATE INDEX IF NOT EXISTS agent_activity_role_route_task
 ON agent_activity(role_id, route, task, phase, state, run_id, id DESC);
-- Attempts-by-task and maintenance-round counts: role + phase + task.
CREATE INDEX IF NOT EXISTS agent_activity_role_phase_task
 ON agent_activity(role_id, phase, task, state);
-- Team-batch idle check: role + state + recency (route covered for done).
CREATE INDEX IF NOT EXISTS agent_activity_role_state_started
 ON agent_activity(role_id, state, started_at DESC, route);
-- Director close/fail updates by run.
CREATE INDEX IF NOT EXISTS agent_activity_run_role_phase
 ON agent_activity(run_id, role_id, phase, state);
