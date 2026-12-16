-- Final D1 read economy (additive, idempotent, quota-deferred by runner).
-- Counter table replaces COUNT(*) scans for director/queue pacing: writers
-- upsert one row per (day, counter); readers fetch a single row.
CREATE TABLE IF NOT EXISTS d1_counters (
  day INTEGER NOT NULL,
  counter TEXT NOT NULL,
  value INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY (day, counter)
);
-- Indexes for the remaining ordered/filtered read paths so no stage scans.
CREATE INDEX IF NOT EXISTS agent_activity_started ON agent_activity(started_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS agent_roles_qualified ON agent_roles(qualified);
CREATE INDEX IF NOT EXISTS research_proposals_decision_seen ON research_proposals(decision, last_seen DESC);
CREATE INDEX IF NOT EXISTS director_assignments_created ON director_assignments(created_at DESC);
CREATE INDEX IF NOT EXISTS director_assignments_status_created ON director_assignments(status, created_at DESC);
CREATE INDEX IF NOT EXISTS chat_tasks_owner_created ON chat_tasks(owner, created_at DESC);
CREATE INDEX IF NOT EXISTS chat_tasks_owner_state ON chat_tasks(owner, state);
CREATE INDEX IF NOT EXISTS engineering_intake_owner_requested ON engineering_intake(owner, requested_at DESC);
CREATE INDEX IF NOT EXISTS team_requests_intake ON team_requests(intake_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS research_cycles_base_started ON research_cycles(base_sha, started DESC);
