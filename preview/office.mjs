import {officeProof,reconcileAttempts} from './office-disposition.mjs';
import {officeState,runLink} from './office-state.mjs';
import {freeModelCaps} from '../src/free-model-budget.mjs';

// Read-only data for the virtual office. GET only; it never writes or calls a model.
// A missing table (before migration 0022) reads as empty rather than failing.
export async function officeRoute(request, env, headers) {
 const reply = (data, status = 200) => Response.json(data, {headers, status});
 if (request.method !== 'GET') return reply({error: 'method_not_allowed'}, 405);
 const db = env.ENGINE_DB, owner = env.GITHUB_ALLOWED_ID;
 if (!db) return reply({error: 'storage_unavailable'}, 503);
 const all = async (sql, ...params) => { try { return (await db.prepare(sql).bind(...params).all()).results ?? []; } catch { return []; } };
 const first = async (sql, ...params) => { try { return await db.prepare(sql).bind(...params).first(); } catch { return null; } };
 const [qualifiedRows, activity, control, intake, tasks, budget, cycles, proposals, direct, proof] = await Promise.all([
  all('SELECT role_id,qualified FROM agent_roles'),
  all('SELECT id,role_id,run_id,task,phase,state,summary,route,tokens,started_at,ended_at FROM agent_activity ORDER BY started_at DESC,id DESC LIMIT 200'),
  first('SELECT paused FROM engineering_control WHERE id=1'),
  // Every open item is included so owner-action counts stay exact; closed history is capped.
  all(`SELECT id,command,status,run_id,requested_at FROM engineering_intake WHERE owner=? AND (status<>'inspected' OR id IN
   (SELECT id FROM engineering_intake WHERE owner=? AND status='inspected' ORDER BY requested_at DESC LIMIT 10)) ORDER BY requested_at DESC LIMIT 200`, owner, owner),
  all(`SELECT * FROM (SELECT id,kind,status,run_id,pr,merge_sha,evidence,requested_at,NULL AS reason FROM engineering_queue WHERE owner=?
   UNION ALL SELECT id,kind,status,run_id,pr,merge_sha,evidence,requested_at,reason FROM engineering_model_tasks WHERE owner=?) AS t
   WHERE status<>'verified' OR id IN (SELECT id FROM (SELECT id,requested_at FROM engineering_queue WHERE owner=? AND status='verified'
    UNION ALL SELECT id,requested_at FROM engineering_model_tasks WHERE owner=? AND status='verified') ORDER BY requested_at DESC LIMIT 20)
   ORDER BY requested_at DESC LIMIT 300`, owner, owner, owner, owner),
  all('SELECT provider,model,requests,tokens FROM ai_model_daily_budget WHERE day=CAST(unixepoch()/86400 AS INTEGER)'),
  all('SELECT run_id,base_sha,outcome,assignment_id,started FROM research_cycles ORDER BY started DESC LIMIT 20'),
  all('SELECT gap,run_id,decision,last_seen FROM research_proposals ORDER BY last_seen DESC LIMIT 50'),
  all(`SELECT id,kind,run_id,pr,merge_sha,reason,stage_owner,created_at AS requested_at,updated_at,
   CASE WHEN status='deployed' AND merge_sha=json_extract(evidence,'$.deployment.sourceSha') THEN 'verified'
    WHEN status='blocked' THEN 'blocked' ELSE 'running' END AS status
   FROM director_assignments WHERE status<>'deployed' OR id IN
    (SELECT id FROM director_assignments WHERE status='deployed' ORDER BY updated_at DESC LIMIT 20)
   ORDER BY created_at DESC LIMIT 100`),
  officeProof(db,env.SOURCE_SHA),
 ]);
 return reply({...officeState({qualifiedRows, activity, paused: control ? control.paused !== 0 : false,
  intake, tasks:reconcileAttempts([...direct,...tasks],proof), budget, caps: freeModelCaps()}),cycles:cycles.map(c=>({...c,link:runLink(c.run_id)})),proposals});
}
