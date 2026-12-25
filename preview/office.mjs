import {officeProof,reconcileAttempts} from './office-disposition.mjs';
import {officeState,runLink} from './office-state.mjs';
import {freeModelCaps} from '../src/free-model-budget.mjs';

// Read-only data for the virtual office. GET only; it never writes or calls a model.
// A missing table (before migration 0022) reads as empty rather than failing.
let officeCache=null;const dbIds=new WeakMap();let dbSeq=0; // {key,at,data} 300s TTL: D1 rows-read economy
export async function officeRoute(request, env, headers) {
 const reply = (data, status = 200) => Response.json(data, {headers, status});
 if (request.method !== 'GET') return reply({error: 'method_not_allowed'}, 405);
 const db = env.ENGINE_DB, owner = env.GITHUB_ALLOWED_ID;
 if(db&&!dbIds.has(db))dbIds.set(db,++dbSeq);
 const cacheKey=env.SOURCE_SHA?owner+'|'+env.SOURCE_SHA+'|'+dbIds.get(db):null;
 if(cacheKey&&!new URL(request.url).searchParams.has('fresh')&&officeCache&&officeCache.key===cacheKey&&Date.now()-officeCache.at<300000)return reply({...officeCache.data,cached:true,cacheAgeSeconds:Math.floor((Date.now()-officeCache.at)/1000)});
 if (!db) return reply({error: 'storage_unavailable'}, 503);
 const all = async (sql, ...params) => { try { return (await db.prepare(sql).bind(...params).all()).results ?? []; } catch { return []; } };
 const first = async (sql, ...params) => { try { return await db.prepare(sql).bind(...params).first(); } catch { return null; } };
 const [qualifiedRows, activity, control, intake, tasks, budget, cycles, proposals, direct, proof, requests, staffing, publications] = await Promise.all([
  all('SELECT role_id,qualified FROM agent_roles'),
  // Control-room truth: live/blocked rows first, then recent history. A plain
  // latest-80 window lets qualify/check chatter push running lanes out, so the
  // room showed 0 running while team runs were publishing (2026-12-25).
  all(`SELECT id,role_id,run_id,task,phase,state,summary,route,tokens,started_at,ended_at FROM agent_activity
   WHERE id IN (SELECT id FROM agent_activity WHERE state IN ('running','needs_owner') ORDER BY started_at DESC,id DESC LIMIT 40)
      OR id IN (SELECT id FROM agent_activity ORDER BY started_at DESC,id DESC LIMIT 60)
   ORDER BY started_at DESC,id DESC LIMIT 80`),
  first('SELECT paused FROM engineering_control WHERE id=1'),
  // Every open item is included so owner-action counts stay exact; closed history is capped.
  all(`SELECT id,command,status,run_id,requested_at FROM engineering_intake WHERE owner=? AND (status<>'inspected' OR id IN
   (SELECT id FROM engineering_intake WHERE owner=? AND status='inspected' ORDER BY requested_at DESC LIMIT 10)) ORDER BY requested_at DESC LIMIT 50`, owner, owner),
  all(`SELECT * FROM (SELECT id,kind,status,run_id,pr,merge_sha,evidence,requested_at,NULL AS reason FROM engineering_queue WHERE owner=?
   UNION ALL SELECT id,kind,status,run_id,pr,merge_sha,evidence,requested_at,reason FROM engineering_model_tasks WHERE owner=?) AS t
   WHERE status<>'verified' OR id IN (SELECT id FROM (SELECT id,requested_at FROM engineering_queue WHERE owner=? AND status='verified'
    UNION ALL SELECT id,requested_at FROM engineering_model_tasks WHERE owner=? AND status='verified') ORDER BY requested_at DESC LIMIT 20)
   ORDER BY requested_at DESC LIMIT 80`, owner, owner, owner, owner),
  all('SELECT provider,model,requests,tokens FROM ai_model_daily_budget WHERE day=CAST(unixepoch()/86400 AS INTEGER)'),
  all('SELECT run_id,base_sha,outcome,assignment_id,started FROM research_cycles ORDER BY started DESC LIMIT 20'),
  all(`SELECT gap,run_id,decision,last_seen,json_extract(evidence,'$.origin') origin,
   json_extract(evidence,'$.owner') lead,json_extract(evidence,'$.acceptance') metric,
   json_extract(evidence,'$.acceptanceAr') metric_ar FROM research_proposals
   ORDER BY json_extract(evidence,'$.priority'),last_seen DESC LIMIT 30`),
  all(`SELECT id,kind,run_id,pr,merge_sha,evidence,reason,stage_owner,created_at AS requested_at,updated_at,
   1 AS director_assignment,
   CASE WHEN status='deployed' AND merge_sha=json_extract(evidence,'$.deployment.sourceSha') THEN 'verified'
    WHEN status IN ('merged','deployed') THEN 'verify_release'
    WHEN status='blocked' AND EXISTS (
     SELECT 1 FROM director_assignments AS recovered
     WHERE recovered.kind=director_assignments.kind AND recovered.status='deployed'
      AND recovered.updated_at>director_assignments.updated_at
      AND recovered.merge_sha=json_extract(recovered.evidence,'$.deployment.sourceSha')
    ) THEN 'historical'
    WHEN status='blocked' THEN 'blocked' ELSE 'running' END AS status
   FROM director_assignments WHERE status<>'deployed' OR id IN
    (SELECT id FROM director_assignments WHERE status='deployed' ORDER BY updated_at DESC LIMIT 20)
   ORDER BY created_at DESC LIMIT 50`),
  officeProof(db,env.SOURCE_SHA),
  all(`SELECT t.intake_id,t.role_id,COALESCE(d.status,t.state) state,t.review_run,d.run_id,d.pr,d.merge_sha,
   d.id AS assignment_id,d.stage_owner,
   CASE WHEN d.status='deployed' AND d.merge_sha=json_extract(d.evidence,'$.deployment.sourceSha') THEN 1 ELSE 0 END AS release_verified
   FROM team_requests t JOIN engineering_intake i ON i.id=t.intake_id LEFT JOIN director_assignments d ON d.id=t.assignment_id
   WHERE i.owner=? ORDER BY t.updated_at DESC LIMIT 50`,owner),
  first("SELECT run_id,json_extract(findings,'$.goals.staffing') report FROM research_cycles WHERE base_sha=? AND json_type(findings,'$.goals.staffing')='object' ORDER BY started DESC LIMIT 1",env.SOURCE_SHA??''),
  // Bot research publications ship outside queue/director tables.
  all(`SELECT gap,run_id,last_seen,json_extract(evidence,'$.pr') pr,json_extract(evidence,'$.mergeSha') merge_sha
   FROM research_proposals WHERE decision='deployed' ORDER BY last_seen DESC LIMIT 50`),
 ]);
 const checks=new Map();
 for(const a of activity){
  if(a.route!=='checks-'+env.SOURCE_SHA||checks.has(a.role_id))continue;
  checks.set(a.role_id,{role:a.role_id,suite:a.task,state:a.state,summary:a.summary,link:runLink(a.run_id)});
 }
 const data={checks:[...checks.values()],...officeState({qualifiedRows, activity, paused: control ? control.paused !== 0 : false,
  intake:intake.map(i=>({...i,request:requests.find(t=>t.intake_id===i.id)})), tasks:reconcileAttempts([...direct,...tasks],proof), budget, caps: freeModelCaps(), publications}),staffing:staffing?{...JSON.parse(staffing.report),link:runLink(staffing.run_id)}:null,cycles:cycles.map(c=>({...c,link:runLink(c.run_id)})),proposals:proposals.map(p=>({...p,link:runLink(p.run_id)}))};
 // Quota-blocked D1 returns empty reads; serve last-known with stale flag
 // instead of a blank office, and never hammer retries.
 if(activity.length===0&&qualifiedRows.length===0&&officeCache&&officeCache.key===cacheKey)return reply({...officeCache.data,stale:true,cacheAgeSeconds:Math.floor((Date.now()-officeCache.at)/1000)});
 if(cacheKey)officeCache={key:cacheKey,at:Date.now(),data};
 return reply(data);
}


