CREATE TABLE IF NOT EXISTS team_requests (
 intake_id TEXT PRIMARY KEY REFERENCES engineering_intake(id),
 role_id TEXT NOT NULL, requirement TEXT, state TEXT NOT NULL,
 reviewed_sha TEXT NOT NULL, review_run TEXT NOT NULL,
 assignment_id TEXT REFERENCES director_assignments(id),
 updated_at INTEGER NOT NULL DEFAULT(unixepoch())
);
CREATE INDEX IF NOT EXISTS team_request_state ON team_requests(state,updated_at);
