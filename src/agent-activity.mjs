import {roleActivation} from './role-activation.mjs';

// Records what each roster role is doing, for the read-only virtual office.
// Best effort by design: a failed write never changes the outcome of a shadow
// run. Only role ids, phases, short summaries, routes and token counts are
// stored; never prompts, model output, keys or source.
const phaseFor = {contract: 'plan', test: 'test', patch: 'implement', research: 'research', review: 'review', advice: 'advise', deterministic: 'verify'};
const known = new Set(roleActivation.map(r => r.id));
const clip = (v, n) => typeof v === 'string' ? v.replace(/\s+/gu, ' ').trim().slice(0, n) || null : null;

export function phaseOfRole(id) {
 const role = roleActivation.find(r => r.id === id);
 return role ? phaseFor[role.output] ?? 'advise' : null;
}

export function createActivityRecorder({db, runId = null, onError = () => {}} = {}) {
 if (!db?.prepare) throw Error('activity_storage_required');
 const run = clip(runId, 40);
 const exec = async (sql, ...params) => {
  try { return await db.prepare(sql).bind(...params).run(); } catch (error) { onError(error); return null; }
 };
 const start = async ({role, phase, task = null, summary = null}) => {
  if (!known.has(role)) return null;
  const r = await exec('INSERT INTO agent_activity(role_id,run_id,task,phase,state,summary) VALUES (?,?,?,?,?,?) RETURNING id',
   role, run, clip(task, 120), phase, 'running', clip(summary, 280));
  return r?.results?.[0]?.id ?? null;
 };
 const finish = async (id, {state, summary = null, route = null, tokens = null}) => {
  if (!Number.isSafeInteger(id)) return;
  await exec('UPDATE agent_activity SET state=?,summary=COALESCE(?,summary),route=?,tokens=?,ended_at=unixepoch() WHERE id=?',
   state, clip(summary, 280), clip(route, 60), Number.isSafeInteger(tokens) ? tokens : null, id);
 };
 const note = async ({role, phase, state, task = null, summary = null}) => {
  if (!known.has(role)) return;
  await exec('INSERT INTO agent_activity(role_id,run_id,task,phase,state,summary,ended_at) VALUES (?,?,?,?,?,?,unixepoch())',
   role, run, clip(task, 120), phase, state, clip(summary, 280));
 };
 let task = null;
 return Object.freeze({
  start, finish, note,
  setTask(value) { task = clip(value, 120); },
  // Wrap the free model infer so every model call shows as one colleague at work.
  // usage is the run's usage log ({prompt, completion} per accepted call).
  wrapInfer(infer, {phase = null, usage = []} = {}) {
   return async request => {
    const role = request?.agent?.role;
    const id = await start({role, phase: phase ?? phaseOfRole(role) ?? 'advise', task});
    const before = usage.length;
    try {
     const reply = await infer(request);
     const spent = usage.slice(before).reduce((n, u) => n + (Number.isSafeInteger(u?.prompt) ? u.prompt : 0) + (Number.isSafeInteger(u?.completion) ? u.completion : 0), 0);
     await finish(id, {state: 'done', route: reply?.route ?? reply?.model ?? null, tokens: spent || null});
     if (role === 'product-owner' && !task) { try { const plan = JSON.parse(reply.content); task = clip(plan?.title ?? plan?.id, 120); } catch {} }
     return reply;
    } catch (error) {
     await finish(id, {state: 'failed', summary: String(error?.message ?? 'failed').slice(0, 120)});
     throw error;
    }
   };
  },
  // Mirror the admitted roster so the office can tell qualified from in-training.
  // Only changed rows are written (D1 write economy, 2026-12-25).
  async syncQualified(qualified) {
   const ids = roleActivation.map(r => r.id);
   const values = ids.map(() => '(?,?,unixepoch())').join(',');
   await exec('INSERT INTO agent_roles(role_id,qualified,updated_at) VALUES ' + values + ' ON CONFLICT(role_id) DO UPDATE SET qualified=excluded.qualified,updated_at=excluded.updated_at WHERE agent_roles.qualified<>excluded.qualified',
    ...ids.flatMap(id => [id, qualified.includes(id) ? 1 : 0]));
  },
  // Passed but not yet admitted needs the owner; a failure is shown as stuck.
  async recordQualification(results, qualified) {
   for (const r of results ?? []) {
    if (!known.has(r?.role)) continue;
    if (r.passed && !qualified.includes(r.role)) await note({role: r.role, phase: 'qualify', state: 'needs_owner', summary: 'Passed qualification; record evidence in the reviewed ledger to admit'});
    else await note({role: r.role, phase: 'qualify', state: r.passed ? 'done' : 'failed', summary: r.passed ? 'Qualified' : clip(r.error ?? r.check ?? 'Qualification check failed', 120)});
   }
  },
 });
}
