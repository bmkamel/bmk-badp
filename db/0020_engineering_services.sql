CREATE TABLE IF NOT EXISTS engineering_knowledge (project_id TEXT NOT NULL, id TEXT NOT NULL, type TEXT NOT NULL, text TEXT NOT NULL, base_sha TEXT NOT NULL, created_at INTEGER NOT NULL DEFAULT (unixepoch()), PRIMARY KEY(project_id,id));
CREATE TABLE IF NOT EXISTS engineering_repository_leases (repository TEXT PRIMARY KEY, project_id TEXT NOT NULL, task_id TEXT NOT NULL, token TEXT NOT NULL, acquired_at INTEGER NOT NULL DEFAULT (unixepoch()));
CREATE TABLE IF NOT EXISTS engineering_skill_audit (id TEXT PRIMARY KEY, project_id TEXT NOT NULL, task_id TEXT NOT NULL, state TEXT NOT NULL, scope_json TEXT NOT NULL, created_at INTEGER NOT NULL DEFAULT (unixepoch()));
CREATE INDEX IF NOT EXISTS engineering_skill_audit_project ON engineering_skill_audit(project_id,created_at DESC);
CREATE INDEX IF NOT EXISTS engineering_knowledge_project ON engineering_knowledge(project_id,created_at DESC);
