-- Virtual office: what each roster role is doing. Written only by the host-side
-- free agent team workflow; read-only for the dashboard. Idempotent.
CREATE TABLE IF NOT EXISTS agent_activity (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 role_id TEXT NOT NULL,
 run_id TEXT,
 task TEXT,
 phase TEXT NOT NULL CHECK(phase IN ('qualify','research','plan','advise','test','implement','verify','review')),
 state TEXT NOT NULL CHECK(state IN ('running','done','failed','needs_owner')),
 summary TEXT,
 route TEXT,
 tokens INTEGER,
 started_at INTEGER NOT NULL DEFAULT (unixepoch()),
 ended_at INTEGER
);
CREATE INDEX IF NOT EXISTS agent_activity_recent ON agent_activity(started_at DESC, id DESC);
CREATE TABLE IF NOT EXISTS agent_roles (
 role_id TEXT PRIMARY KEY,
 qualified INTEGER NOT NULL DEFAULT 0 CHECK(qualified IN (0,1)),
 updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);
