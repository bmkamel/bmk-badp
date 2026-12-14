CREATE TABLE IF NOT EXISTS research_proposals(
 gap TEXT PRIMARY KEY, first_seen INTEGER DEFAULT(unixepoch()), last_seen INTEGER DEFAULT(unixepoch()),
 base_sha TEXT NOT NULL, run_id TEXT NOT NULL, decision TEXT NOT NULL, evidence TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS research_cycles(
 run_id TEXT PRIMARY KEY, base_sha TEXT NOT NULL, started INTEGER DEFAULT(unixepoch()),
 outcome TEXT NOT NULL, assignment_id TEXT, findings TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS director_routes(
 id INTEGER PRIMARY KEY, run_id TEXT NOT NULL, provider TEXT NOT NULL, kind TEXT NOT NULL,
 outcome TEXT NOT NULL, elapsed_ms INTEGER NOT NULL, cost REAL, recorded INTEGER DEFAULT(unixepoch())
);
