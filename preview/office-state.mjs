import {officeRoster} from './office-roster.mjs';

// Pure mapping from recorded data to what each colleague in the virtual office
// shows. Nothing here is invented: every status is derived from a D1 row.
export const officeStatuses = Object.freeze(['needs_you','working','next','break','blocked','paused','idle','training']);
const phaseOrder = ['research','plan','advise','test','implement','verify','review'];
const nextRoles = {research:['public-researcher'],plan:['product-owner'],test:['unit-test-specialist'],
 implement:['frontend-engineer'],verify:['quality-lead','scope-reviewer'],review:['company-director']};
const staleAfter = 45 * 60;
const recentFailure = 24 * 3600;

const int = v => Number.isSafeInteger(Number(v)) ? Number(v) : 0;
const text = (v, max) => typeof v === 'string' ? v.slice(0, max) : null;

// Wave 1 is the default team, matching scripts/free-agent-shadow.mjs.
export function qualifiedSet(rows) {
 const known = new Set(officeRoster.map(r => r.id));
 const listed = (Array.isArray(rows) ? rows : []).filter(r => known.has(r?.role_id));
 if (!listed.length) return new Set(officeRoster.filter(r => r.wave === 1).map(r => r.id));
 return new Set(listed.filter(r => Number(r.qualified) === 1).map(r => r.role_id));
}

export function cloudQuota(budgetRows, caps) {
 return (caps ?? []).map(cap => {
  const row = (budgetRows ?? []).find(b => b?.provider === cap.provider && b?.model === cap.model) ?? {};
  const requests = int(row.requests), tokens = int(row.tokens);
  return Object.freeze({provider: cap.provider, model: cap.model, requests, requestCap: cap.requests, tokens, tokenCap: cap.tokens,
   exhausted: requests >= cap.requests || tokens >= cap.tokens * 0.98});
 });
}

// The roles due next in the latest active shadow run, from its recorded phases.
function upNext(activity, now) {
 const latest = activity.find(a => a.run_id);
 if (!latest) return new Set();
 const run = activity.filter(a => a.run_id === latest.run_id);
 if (!run.some(a => a.state === 'running' && now - a.started_at < staleAfter)) return new Set();
 if (run.some(a => a.phase === 'qualify' || a.state === 'failed')) return new Set();
 const reached = Math.max(...run.map(a => phaseOrder.indexOf(a.phase)));
 for (const phase of phaseOrder.slice(reached + 1)) if (nextRoles[phase]) return new Set(nextRoles[phase]);
 return new Set();
}

export function officeState({qualifiedRows = [], activity = [], paused = false, needsScope = 0, budget = [], caps = [], tasks = {}, now = Math.floor(Date.now() / 1000)} = {}) {
 const known = new Set(officeRoster.map(r => r.id));
 const rows = (Array.isArray(activity) ? activity : []).filter(a => known.has(a?.role_id)).map(a => ({
  id: int(a.id), role_id: a.role_id, run_id: text(a.run_id, 40), task: text(a.task, 120), phase: text(a.phase, 20), state: text(a.state, 20),
  summary: text(a.summary, 280), route: text(a.route, 60), tokens: a.tokens == null ? null : int(a.tokens), started_at: int(a.started_at), ended_at: a.ended_at == null ? null : int(a.ended_at),
 })).sort((a, b) => b.started_at - a.started_at || b.id - a.id);
 const qualified = qualifiedSet(qualifiedRows);
 const quota = cloudQuota(budget, caps);
 const cloudOut = quota.length > 0 && quota.every(q => q.exhausted);
 const next = upNext(rows, now);
 const scope = int(needsScope);
 const colleagues = officeRoster.map(role => {
  const last = rows.find(a => a.role_id === role.id) ?? null;
  const isQualified = qualified.has(role.id);
  let status = 'idle', note = null;
  if (paused) status = 'paused';
  else if (last?.state === 'running' && now - last.started_at < staleAfter) status = 'working';
  else if (last?.state === 'needs_owner') status = 'needs_you';
  else if (role.id === 'product-owner' && scope > 0) { status = 'needs_you'; note = 'needs_scope'; }
  else if (!isQualified) status = 'training';
  else if (next.has(role.id)) status = 'next';
  else if (role.execution === 'model' && cloudOut) status = 'break';
  else if (last?.state === 'failed' && now - (last.ended_at ?? last.started_at) < recentFailure) status = 'blocked';
  return Object.freeze({id: role.id, team: role.team, wave: role.wave, execution: role.execution, title: role.title, titleAr: role.titleAr,
   charter: role.charter, charterAr: role.charterAr, qualified: isQualified, status, note, needsScope: note ? scope : 0, last});
 });
 const count = s => colleagues.filter(c => c.status === s).length;
 return Object.freeze({
  generatedAt: new Date(now * 1000).toISOString(), paused: Boolean(paused), colleagues,
  stats: Object.freeze({needsYou: count('needs_you'), working: count('working'), qualified: colleagues.filter(c => c.qualified).length,
   roles: colleagues.length, verifiedTasks: int(tasks.verified), mergedTasks: int(tasks.merged),
   tokensToday: quota.reduce((n, q) => n + q.tokens, 0), cloudExhausted: cloudOut}),
  quota, feed: rows.slice(0, 30),
 });
}
