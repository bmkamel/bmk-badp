// Keep a short free-tier cooldown when a new main revision invalidates a task's
// authorization. Carry time only, never the proposal, lease, or authorization.
// The spend guard is the per-provider daily counter (d1-ai-budget.mjs), which
// refuses before any request is sent, so a retry with every provider spent costs
// nothing. The task-level hold is therefore short: it lets a newly configured or
// still-unspent provider pick the task up the same day instead of at midnight.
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
 SELECT i.id,i.owner,i.kind,i.research,i.base_sha,COALESCE(MIN(c.until,unixepoch()+600),0),
        CASE WHEN c.until IS NOT NULL THEN 'daily_quota' END
 FROM incoming i CROSS JOIN cooldown c
 WHERE EXISTS(SELECT 1 FROM engineering_control WHERE id=1 AND paused=0)`;

export const persistedGenerationReason = result => result.reason === 'daily_quota'
  ? 'daily_quota' : (result.diagnostic ?? result.reason);

// A provider-side 429 may be a minute-level cap: retry after ten minutes. A
// daily-quota deferral retries after an hour (or at the UTC reset if sooner). The per-provider D1 daily counter still counts that call.
export const rateLimited = result => ['cloud_rate_limited','groq_rate_limit','cerebras_rate_limit','workers_ai_rate_limit'].includes(result.reason)
  && onlyCapacityFailures(result);
// Keep a task's attempts only when every provider failed for capacity (quota or
// rate limit). Any invalid proposal or other failure consumes an attempt.
export const onlyCapacityFailures = result => !Array.isArray(result.attempts)
  || result.attempts.every(a => a.outcome === 'daily_quota' || a.outcome === 'rate_limited');

// One recorder for every generation path. A usage row that the database refuses
// (for example before db/0023 is applied) is written to the job log instead, so
// an attempt is never silently dropped and recording never aborts generation.
export function createUsageRecorder({ query, owner, ownerId, run, log = console.log }) {
  if (!['task_id','assignment_id'].includes(owner)) throw Error('invalid_usage_owner');
  const tokens = n => Number.isSafeInteger(n) && n >= 0 ? n : null;
  return async (provider, outcome, usage) => {
    const row = { provider, outcome, prompt: tokens(usage?.prompt_tokens), completion: tokens(usage?.completion_tokens) };
    if (!usageTableProviders.includes(provider)) { log('Model usage: ' + JSON.stringify(row)); return; }
    try {
      await query('INSERT INTO engineering_usage(' + owner + ',run_id,provider,outcome,prompt_tokens,completion_tokens,reported_cost) VALUES (?,?,?,?,?,?,?)',
        ownerId, run, provider, outcome, row.prompt, row.completion, usage?.cost === 0 ? 0 : null);
    } catch { log('Model usage (not stored): ' + JSON.stringify(row)); }
  };
}
export const deferModelGeneration = `UPDATE engineering_model_tasks
 SET status=CASE WHEN attempts>=3 AND ?=0 THEN 'blocked' ELSE 'queued' END,
     attempts=attempts-?, reason=?, lease_until=0,
     available_at=CASE WHEN ?=1 THEN unixepoch()+600 ELSE MIN(unixepoch()+3600,(CAST(unixepoch()/86400 AS INTEGER)+1)*86400) END
 WHERE id=? AND run_id=? AND status='running'`;

// Providers accepted by the engineering_usage CHECK constraint (db/0023).
export const usageTableProviders = Object.freeze(['groq','openrouter-free','cerebras','workers-ai']);
