CREATE INDEX IF NOT EXISTS agent_activity_claim ON agent_activity(role_id,phase,route,task,state,started_at DESC);
CREATE INDEX IF NOT EXISTS research_cycles_started ON research_cycles(started DESC);
CREATE INDEX IF NOT EXISTS research_proposals_seen ON research_proposals(last_seen DESC);
CREATE INDEX IF NOT EXISTS director_assignments_status_updated ON director_assignments(status,updated_at DESC);
CREATE INDEX IF NOT EXISTS engineering_intake_owner_status ON engineering_intake(owner,status,requested_at DESC);
CREATE INDEX IF NOT EXISTS engineering_queue_owner_status ON engineering_queue(owner,status,requested_at DESC);
CREATE INDEX IF NOT EXISTS engineering_model_tasks_owner_status ON engineering_model_tasks(owner,status,requested_at DESC);
CREATE INDEX IF NOT EXISTS team_requests_updated ON team_requests(updated_at DESC);
CREATE INDEX IF NOT EXISTS ai_model_daily_budget_day ON ai_model_daily_budget(day);
