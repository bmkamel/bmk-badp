-- Reliability/evals: learning memory + merged bot publication changelog.
-- Additive and idempotent; quota-deferred like every other migration.
-- Lessons store only fixed trusted text keyed by taxonomy category, never
-- model output, so recall into prompts cannot inject instructions.
CREATE TABLE IF NOT EXISTS reliability_lessons (
 category TEXT NOT NULL,
 task_type TEXT NOT NULL,
 lesson TEXT NOT NULL,
 occurrences INTEGER NOT NULL DEFAULT 1,
 last_seen INTEGER NOT NULL DEFAULT (unixepoch()),
 PRIMARY KEY (category, task_type)
);
CREATE INDEX IF NOT EXISTS reliability_lessons_rank
 ON reliability_lessons(task_type, occurrences DESC);
CREATE TABLE IF NOT EXISTS bot_publications (
 pr INTEGER PRIMARY KEY,
 merge_sha TEXT,
 gap TEXT,
 contract TEXT,
 title TEXT,
 run_id TEXT,
 merged_at INTEGER,
 deployed_at INTEGER,
 recorded_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS bot_publications_recent
 ON bot_publications(COALESCE(deployed_at, merged_at) DESC, pr DESC);
