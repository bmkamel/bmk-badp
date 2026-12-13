// Keep the free-tier cooldown when a new main revision invalidates a task's
// authorization. Carry time only, never the proposal, lease, or authorization.
export const blockStaleDashboardTasks = `UPDATE engineering_model_tasks
 SET status='blocked',lease_until=0,
     reason=CASE WHEN reason='daily_quota' AND available_at>unixepoch()
                 THEN 'stale_source_base_daily_quota' ELSE 'stale_source_base' END
 WHERE kind LIKE 'dashboard-%'
   AND (status='queued' OR (status='running' AND lease_until<unixepoch()))
   AND base_sha IS NOT NULL AND base_sha<>?`;

export const enqueueDashboardTask = `WITH incoming(id,owner,kind,research,base_sha) AS (VALUES (?,?,?,?,?)),
 cooldown AS (
   SELECT MAX(t.available_at) AS until
   FROM engineering_model_tasks t JOIN incoming i ON t.owner=i.owner AND t.kind=i.kind
   WHERE t.status='blocked' AND t.reason='stale_source_base_daily_quota' AND t.available_at>unixepoch()
 )
 INSERT OR IGNORE INTO engineering_model_tasks(id,owner,kind,research,base_sha,available_at,reason)
 SELECT i.id,i.owner,i.kind,i.research,i.base_sha,COALESCE(c.until,0),
        CASE WHEN c.until IS NOT NULL THEN 'daily_quota' END
 FROM incoming i CROSS JOIN cooldown c
 WHERE EXISTS(SELECT 1 FROM engineering_control WHERE id=1 AND paused=0)`;

export const persistedGenerationReason = result => result.reason === 'daily_quota'
  ? 'daily_quota' : (result.diagnostic ?? result.reason);
