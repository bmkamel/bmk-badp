-- Direct self-development: the BADP director assigns one task per run without
-- the legacy engineering queue. Each assignment names a distinct owner role for
-- research, implementation, QA, review and release, and keeps its evidence.
CREATE TABLE IF NOT EXISTS director_assignments (
 id TEXT PRIMARY KEY,
 kind TEXT NOT NULL,
 base_sha TEXT NOT NULL,
 branch TEXT NOT NULL,
 roles TEXT NOT NULL,
 research TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'assigned' CHECK(status IN ('assigned','implemented','qa_passed','pr_open','merged','deployed','blocked')),
 stage_owner TEXT NOT NULL,
 run_id TEXT NOT NULL,
 pr INTEGER, merge_sha TEXT, provider TEXT, reason TEXT, evidence TEXT,
 created_at INTEGER NOT NULL DEFAULT (unixepoch()),
 updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS director_assignments_recent ON director_assignments(created_at DESC);
-- Usage is an attempt-level audit stream for every routed free provider. The
-- previous CHECK accepted only groq and openrouter-free, so a Cerebras attempt
-- failed with HTTP 400. Rows keep their ids, and each row belongs to exactly one
-- legacy task or one direct assignment.
-- D1 runs a /query batch as one transaction; the DROP also makes a re-run safe.
DROP TABLE IF EXISTS engineering_usage_providers_next;
CREATE TABLE engineering_usage_providers_next (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 task_id TEXT REFERENCES engineering_model_tasks(id),
 assignment_id TEXT REFERENCES director_assignments(id),
 run_id TEXT NOT NULL,
 provider TEXT NOT NULL CHECK(provider IN ('groq','openrouter-free','cerebras','workers-ai')),
 outcome TEXT NOT NULL CHECK(outcome IN ('accepted','daily_quota','rate_limited','provider_or_validation_failure','invalid_proposal')),
 prompt_tokens INTEGER, completion_tokens INTEGER, reported_cost REAL,
 recorded_at INTEGER NOT NULL DEFAULT (unixepoch()),
 CHECK((task_id IS NULL) <> (assignment_id IS NULL))
);
INSERT INTO engineering_usage_providers_next(id,task_id,run_id,provider,outcome,prompt_tokens,completion_tokens,reported_cost,recorded_at)
 SELECT id,task_id,run_id,provider,outcome,prompt_tokens,completion_tokens,reported_cost,recorded_at
 FROM engineering_usage;
DROP TABLE engineering_usage;
ALTER TABLE engineering_usage_providers_next RENAME TO engineering_usage;
CREATE INDEX engineering_usage_attempts_recorded ON engineering_usage(recorded_at DESC,task_id);
CREATE INDEX engineering_usage_providers_v2 ON engineering_usage(assignment_id,recorded_at);
