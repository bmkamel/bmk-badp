import {officeRoster} from './office-roster.mjs';
import {officeProof,reconcileAttempts,routineRequest} from './office-disposition.mjs';
import {boundedJson} from './chat.mjs';
import {taskWorkspace} from './task-workspace.mjs';

const valid = /^[a-f0-9-]{36}$/;
export async function engineeringRoute(request, env, headers) {
  const url = new URL(request.url);
  const db = env.ENGINE_DB;
  const owner = env.GITHUB_ALLOWED_ID;
  const reply = (data, status = 200) => Response.json(data, {headers, status});
  if (!db) return reply({error:'storage_unavailable'}, 503);
  try {
    if (request.method === 'GET') {
      const {results} = await db.prepare(`SELECT * FROM (
        SELECT id,kind,recipe,status,run_id,pr,merge_sha,evidence,requested_at,attempts,NULL AS reason,NULL AS research,NULL AS provider FROM engineering_queue WHERE owner=?
        UNION ALL SELECT id,kind,NULL,status,run_id,pr,merge_sha,evidence,requested_at,attempts,reason,research,provider FROM engineering_model_tasks WHERE owner=?
        ) ORDER BY requested_at DESC LIMIT 30`).bind(owner,owner).all();
      const intake = await db.prepare('SELECT id,command,status,run_id,summary FROM engineering_intake WHERE owner=? ORDER BY requested_at DESC LIMIT 15').bind(owner).all();
      const control = await db.prepare('SELECT paused FROM engineering_control WHERE id=1').first();
      const inspection = await db.prepare('SELECT day,base_sha,observed_sha,source_status,run_id FROM engineering_inspections ORDER BY day DESC LIMIT 1').first();
      const discoveryRow = await db.prepare('SELECT day,base_sha,run_id,report FROM engineering_discovery_runs ORDER BY day DESC,created_at DESC LIMIT 1').first();
      let discovery = null;
      if (discoveryRow) {
        try { discovery = {...discoveryRow,report:JSON.parse(discoveryRow.report)}; }
        catch { discovery = {...discoveryRow,report:null}; }
      }
      const usage=await db.prepare(`SELECT u.task_id,u.run_id,u.provider,u.outcome,u.prompt_tokens,u.completion_tokens,u.reported_cost
        FROM engineering_usage u JOIN engineering_model_tasks t ON t.id=u.task_id
        WHERE t.owner=? ORDER BY u.recorded_at DESC LIMIT 30`).bind(owner).all();
      const workspace=taskWorkspace({tasks:reconcileAttempts(results,await officeProof(db,env.SOURCE_SHA)),intake:intake.results,paused:control?.paused!==0});
      const dailyProviderUsage=await db.prepare("SELECT CAST(unixepoch()/86400 AS INTEGER) AS day,COALESCE(SUM(requests),0) AS requests,COALESCE(SUM(units),0) AS units,NULL AS reportedCost FROM ai_daily_budget WHERE provider IN ('groq','openrouter-free','cerebras','workers-ai') AND day=CAST(unixepoch()/86400 AS INTEGER)").first();
      return reply({generatedAt:new Date().toISOString(),tasks:results,intake:intake.results,usage:usage.results,paused:control?.paused!==0,inspection,discovery,dailyProviderUsage,workspace});
    }
    if (request.method !== 'POST' || request.headers.get('Origin') !== url.origin) return reply({error:'origin_not_allowed'}, 403);
    const data = await boundedJson(request).catch(() => null);
    if (!data) return reply({error:'invalid_input'},400);
    if (data.action === 'pause-system' || data.action === 'resume-system') {
      await db.prepare('UPDATE engineering_control SET paused=?,updated_at=unixepoch() WHERE id=1')
        .bind(data.action==='pause-system'?1:0).run();
      return reply({ok:true},202);
    }
    if (!valid.test(data.id ?? '')) return reply({error:'invalid_input'}, 400);
    if (data.action==='inspect') {
      const command=data.command;
      if(typeof command!=='string'||!command.trim()||command.length>2000) return reply({error:'invalid_input'},400);
      const scoped=/(واجهة|واجهات|لوحة|interface|dashboard|landing|theme|language)/iu.test(command);
      const team=typeof data.teamRole==='string'&&officeRoster.some(r=>r.id===data.teamRole)&&command.endsWith('\n(@'+data.teamRole+')');
      if(data.teamRole!==undefined&&(!team||/password\s*[:=]|api[_ -]?key\s*[:=]|Bearer\s+|gh[pousr]_|github_pat_|sk-(?:or-|proj-)|gsk_|private key|كلمة المرور\s*[:=]/iu.test(command)))return reply({error:'invalid_input'},400);
      const status=scoped?'queued':'needs_scope';
      await db.prepare(`INSERT OR IGNORE INTO engineering_intake(id,owner,command,status)
        SELECT ?,?,?,? WHERE (SELECT COUNT(*) FROM engineering_intake WHERE owner=? AND requested_at>unixepoch()-86400)<20`)
        .bind(data.id,owner,command,status,owner).run();
      const record=await db.prepare('SELECT id,command,status FROM engineering_intake WHERE owner=? AND id=?').bind(owner,data.id).first();
      if(!record) return reply({error:'daily_limit'},429);
      return record.command===command ? reply({id:record.id,status:record.status,...(team||record.status==='needs_scope'&&routineRequest(command)?{delegated:true}:{})},202) : reply({error:'invalid_state'},409);
    }
    if (data.action === 'pause' || data.action === 'resume') {
      const from = data.action === 'pause' ? 'queued' : 'paused';
      const to = data.action === 'pause' ? 'paused' : 'queued';
      const result = await db.prepare('UPDATE engineering_queue SET status=? WHERE owner=? AND id=? AND status=?')
        .bind(to,owner,data.id,from).run();
      if(result.meta.changes===1) return reply({id:data.id},202);
      for(const table of ['engineering_model_tasks','engineering_intake']) {
        const changed=await db.prepare('UPDATE '+table+' SET status=? WHERE owner=? AND id=? AND status=?').bind(to,owner,data.id,from).run();
        if(changed.meta.changes===1) return reply({id:data.id},202);
      }
      return reply({error:'invalid_state'},409);
    }
    if (data.kind !== 'dashboard-theme') return reply({error:'invalid_input'}, 400);
    await db.prepare("INSERT OR IGNORE INTO engineering_queue(id,owner,kind) SELECT ?,?,? WHERE NOT EXISTS(SELECT 1 FROM engineering_queue WHERE owner=? AND kind=? AND status IN ('queued','running','paused','verified'))")
      .bind(data.id,owner,data.kind,owner,data.kind).run();
    const recorded = await db.prepare("SELECT id FROM engineering_queue WHERE owner=? AND kind=? AND status IN ('queued','running','paused','verified') ORDER BY requested_at DESC LIMIT 1")
      .bind(owner,data.kind).first();
    return reply(recorded ?? {error:'queue_unavailable'}, recorded ? 202 : 503);
  } catch { return reply({error:'queue_unavailable'}, 503); }
}

// Bilingual queue stage labels
export function queueStageLabel(status, lang) {
  const en = {
    queued: "Queued",
    running: "Running",
    paused: "Paused",
    blocked: "Blocked",
    verified: "Verified",
    needs_scope: "Needs Scope"
  };
  const ar = {
    queued: "مُقَطَع",
    running: "جاري التنفيذ",
    paused: "مُوقَف",
    blocked: "محجوب",
    verified: "مُتحقق",
    needs_scope: "يحتاج إلى نطاق"
  };
  const map = lang === "ar" ? ar : en;
  const label = map[status] || map["queued"];
  return label;
}

// Queue health assessment
export function queueHealth(tasks, lang) {
  // Unverified when input is not an array
  if (!Array.isArray(tasks)) {
    return {
      verdict: 'unverified',
      label: queueStageLabel('needs_scope', lang),
      blocked: 0,
      queued: 0,
      running: 0
    };
  }
  let blocked = 0, queued = 0, running = 0;
  for (const t of tasks) {
    switch (t.status) {
      case 'blocked':
        blocked++;
        break;
      case 'queued':
        queued++;
        break;
      case 'running':
        running++;
        break;
    }
  }
  let verdict;
  if (blocked > 0) {
    verdict = 'blocked';
  } else if (queued > 0 && queued > running * 2) {
    verdict = 'saturated';
  } else if (running > 0) {
    verdict = 'flowing';
  } else {
    verdict = 'idle';
  }
  return {
    verdict,
    label: queueStageLabel(verdict, lang),
    blocked,
    queued,
    running
  };
}

export function bottleneckTask(tasks) {
  if (!Array.isArray(tasks)) return null;
  const blocked = tasks.find(t => t.status === 'blocked');
  if (blocked) return { id: blocked.id, status: blocked.status };
  const queued = tasks.find(t => t.status === 'queued');
  return queued ? { id: queued.id, status: queued.status } : null;
}

// Queue completion forecast
export function queueForecast(tasks, perHour) {
  const queued = Array.isArray(tasks) ? tasks.filter(t => t.status === 'queued').length : 0;
  const hours = perHour > 0 ? Math.round((queued / perHour) * 10) / 10 : null;
  const verdict = hours === null ? 'unverified' : queued === 0 ? 'clear' : 'forecast';
  return Object.freeze({ queued, hours, verdict });
}

export function engineeringSummary(tasks) {
  if (!Array.isArray(tasks)) {
    return Object.freeze({ total: 0, queued: 0, running: 0, blocked: 0, verified: 0 });
  }
  const counts = { total: 0, queued: 0, running: 0, blocked: 0, verified: 0 };
  for (const t of tasks) {
    counts.total++;
    if (t && typeof t.status === 'string') {
      const s = t.status;
      if (s in counts && s !== 'total') {
        counts[s]++;
      }
    }
  }
  return Object.freeze(counts);
}

export function blockedTaskCount(tasks) {
  if (!Array.isArray(tasks)) return 0;
  let count = 0;
  for (const t of tasks) {
    if (t && t.status === 'blocked') count++;
  }
  return count;
}

export function verifiedTaskCount(tasks) {
  if (!Array.isArray(tasks)) return 0;
  let count = 0;
  for (const t of tasks) {
    if (t && t.status === 'verified') count++;
  }
  return count;
}

export function queuedTaskCount(tasks) {
  if (!Array.isArray(tasks)) return 0;
  let count = 0;
  for (const t of tasks) {
    if (t && t.status === 'queued') count++;
  }
  return count;
}

export function queueBoard(tasks, lang) {
  const statuses = ['queued', 'running', 'blocked', 'verified'];
  const board = statuses.map(status => {
    const count = Array.isArray(tasks) ? tasks.filter(t => t && t.status === status).length : 0;
    return Object.freeze({ status, count, label: queueStageLabel(status, lang) });
  });
  return Object.freeze(board);
}

export function oldestQueuedTask(tasks) {
  if (!Array.isArray(tasks)) return null;
  let best = null;
  for (const t of tasks) {
    if (t?.status !== 'queued') continue;
    const hasNum = typeof t.requested_at === 'number';
    const req = hasNum ? t.requested_at : Infinity;
    if (best === null) {
      best = {
        id: t.id,
        status: t.status,
        requested_at: hasNum ? t.requested_at : null
      };
      continue;
    }
    const bestHasNum = typeof best.requested_at === 'number';
    const bestReq = bestHasNum ? best.requested_at : Infinity;
    if (req < bestReq) {
      best = {
        id: t.id,
        status: t.status,
        requested_at: hasNum ? t.requested_at : null
      };
    }
    // equal timestamps keep earlier (input order) – do nothing
  }
  return best ? Object.freeze(best) : null;
}

export function queueAttentionBoard(tasks, lang) {
  if (!Array.isArray(tasks)) {
    return Object.freeze({
      blocked: 0,
      queued: 0,
      running: 0,
      attention: false,
      label: lang === "ar" ? "لوحة الانتباه" : "Attention Board"
    });
  }
  const blocked = tasks.filter(t => t && t.status === 'blocked').length;
  const queued = tasks.filter(t => t && t.status === 'queued').length;
  const running = tasks.filter(t => t && t.status === 'running').length;
  const attention = blocked > 0;
  const label = lang === "ar" ? "لوحة الانتباه" : "Attention Board";
  return Object.freeze({ blocked, queued, running, attention, label });
}

export function queueSummaryBoard(tasks, lang) {
  const total = Array.isArray(tasks) ? tasks.length : 0;
  const blocked = Array.isArray(tasks) ? tasks.filter(t => t && t.status === 'blocked').length : 0;
  const percentBlocked = total === 0 ? null : Math.round((blocked / total) * 100);
  const label = lang === 'ar' ? 'ملخص الطابور' : 'Queue Summary';
  return Object.freeze({ total, blocked, percentBlocked, label });
}

export function queueLoadBoard(tasks, lang) {
  if (!Array.isArray(tasks)) {
    return Object.freeze({ queued: 0, running: 0, load: 0, label: lang === 'ar' ? 'الحمل' : 'Load' });
  }
  const queued = tasks.filter(t => t && t.status === 'queued').length;
  const running = tasks.filter(t => t && t.status === 'running').length;
  const load = queued + running;
  const label = lang === 'ar' ? 'الحمل' : 'Load';
  return Object.freeze({ queued, running, load, label });
}

export function queueClearBoard(tasks, lang) {
  if (!Array.isArray(tasks)) {
    const label = lang === 'ar' ? 'لوحة الطابور الواضح' : 'Queue Clear Board';
    return Object.freeze({ blocked: null, clear: null, label });
  }
  const blocked = tasks.filter(t => t && t.status === 'blocked').length;
  const clear = blocked === 0;
  const label = lang === 'ar' ? 'لوحة الطابور الواضح' : 'Queue Clear Board';
  return Object.freeze({ blocked, clear, label });
}

export function queueRisk(tasks, lang) {
  if (!Array.isArray(tasks)) {
    return Object.freeze({
      verdict: 'unverified',
      label: lang === 'ar' ? 'غير مُتحقق' : 'Unverified',
      blocked: 0,
      queued: 0,
      running: 0
    });
  }
  let blocked = 0, queued = 0, running = 0;
  for (const t of tasks) {
    if (t && typeof t.status === 'string') {
      if (t.status === 'blocked') blocked++;
      else if (t.status === 'queued') queued++;
      else if (t.status === 'running') running++;
    }
  }
  let verdict;
  if (blocked > 0) verdict = 'critical';
  else if (queued > running && queued > 0) verdict = 'watch';
  else if (running > 0) verdict = 'flowing';
  else verdict = 'idle';
  const labels = {
    critical: lang === 'ar' ? 'حرج' : 'Critical',
    watch: lang === 'ar' ? 'مراقبة' : 'Watch',
    flowing: lang === 'ar' ? 'سليم' : 'Flowing',
    idle: lang === 'ar' ? 'خامل' : 'Idle',
    unverified: lang === 'ar' ? 'غير مُتحقق' : 'Unverified'
  };
  return Object.freeze({ verdict, label: labels[verdict], blocked, queued, running });
}

export function queueNextAction(tasks, lang) {
  if (!Array.isArray(tasks)) {
    return Object.freeze({ action: 'unverified', label: lang === 'ar' ? 'غير مُتحقق' : 'Unverified' });
  }
  const hasBlocked = tasks.some(t => t && t.status === 'blocked');
  if (hasBlocked) {
    return Object.freeze({ action: 'unblock', label: lang === 'ar' ? 'فك الحجب' : 'Unblock' });
  }
  const hasQueuedOrRunning = tasks.some(t => t && (t.status === 'queued' || t.status === 'running'));
  if (hasQueuedOrRunning) {
    return Object.freeze({ action: 'run', label: lang === 'ar' ? 'تشغيل' : 'Run' });
  }
  return Object.freeze({ action: 'idle', label: lang === 'ar' ? 'خامل' : 'Idle' });
}

export function queueDoneBoard(tasks, lang) {
  if (!Array.isArray(tasks)) {
    return Object.freeze({ total: 0, done: 0, percent: null, label: lang === 'ar' ? 'لوحة الإنجاز' : 'Done Board' });
  }
  const total = tasks.length;
  const done = tasks.filter(t => t && t.status === 'done').length;
  const percent = total === 0 ? null : Math.round((done / total) * 100);
  const label = lang === 'ar' ? 'لوحة الإنجاز' : 'Done Board';
  return Object.freeze({ total, done, percent, label });
}

export function queueFailedBoard(tasks, lang) {
  if (!Array.isArray(tasks)) {
    return Object.freeze({ failed: null, blocked: null, attention: null, label: lang === 'ar' ? 'فشل' : 'Failed' });
  }
  const failed = tasks.filter(t => t && t.status === 'failed').length;
  const blocked = tasks.filter(t => t && t.status === 'blocked').length;
  const attention = failed > 0 || blocked > 0;
  const label = lang === 'ar' ? 'فشل' : 'Failed';
  return Object.freeze({ failed, blocked, attention, label });
}

export function queueRunningBoard(tasks, lang) {
  if (!Array.isArray(tasks)) {
    return Object.freeze({ total: 0, running: 0, percent: null, label: lang === 'ar' ? 'لوحة الطابور' : 'Queue Board' });
  }
  const total = tasks.length;
  const running = tasks.filter(t => t && t.status === 'running').length;
  const percent = total === 0 ? null : Math.round((running / total) * 100);
  const label = lang === 'ar' ? 'لوحة الطابور' : 'Queue Board';
  return Object.freeze({ total, running, percent, label });
}

export function queueQueuedBoard(tasks, lang) {
  if (!Array.isArray(tasks)) {
    const label = lang === 'ar' ? 'لوحة الطابور المنتظر' : 'Queue Queued Board';
    return Object.freeze({ total: 0, queued: 0, waiting: 0, label });
  }
  const total = tasks.length;
  const queued = tasks.filter(t => t && t.status === 'queued').length;
  const blocked = tasks.filter(t => t && t.status === 'blocked').length;
  const waiting = queued + blocked;
  const label = lang === 'ar' ? 'لوحة الطابور المنتظر' : 'Queue Queued Board';
  return Object.freeze({ total, queued, waiting, label });
}