import {skillFor} from './team-skills.mjs';
import {routineRequest} from './office-disposition.mjs';
import {officeRoster,activeOfficeRoster} from './office-roster.mjs';
import {resolveRole} from '../src/roster-restructure.mjs';
import {leadership,reportsTo} from '../src/company-leadership.mjs';
import {roleProfiles} from './office-roles.mjs';

// Pure mapping from recorded D1 rows to the control room. Nothing is invented:
// a role is "running" only with a fresh activity row, qualification is "not
// verified" when no qualification record exists, and every task gets exactly
// one accountable owner from a fixed rule on its recorded state.
export const controlStatuses = Object.freeze(['running','waiting','blocked','assigned','completed','available','needs_qualification','not_verified']);
const repo = 'https://github.com/bmkamel/bmk-badp';
const staleAfter = 45 * 60, recent = 24 * 3600;
const L = (en, ar) => Object.freeze({en, ar});
const int = v => Number.isSafeInteger(Number(v)) ? Number(v) : 0;
const text = (v, max) => typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null;

// Evidence becomes a link only when it is one of this repository's own URLs.
export const runLink = id => /^[0-9]{1,20}$/u.test(String(id ?? '')) ? {kind: 'run', url: `${repo}/actions/runs/${id}`} : null;
const prLink = n => Number.isSafeInteger(Number(n)) && Number(n) > 0 ? {kind: 'pr', url: `${repo}/pull/${Number(n)}`} : null;
const commitLink = sha => /^[a-f0-9]{7,40}$/u.test(String(sha ?? '')) ? {kind: 'commit', url: `${repo}/commit/${sha}`} : null;
const urlLink = v => {
 const m = /^https:\/\/github\.com\/bmkamel\/bmk-badp\/(actions\/runs\/[0-9]{1,20}|pull\/[0-9]{1,9}|commit\/[a-f0-9]{7,40})$/u.exec(String(v ?? '').trim());
 return m ? {kind: m[1].split('/')[0] === 'actions' ? 'run' : m[1].split('/')[0] === 'pull' ? 'pr' : 'commit', url: `${repo}/${m[1]}`} : null;
};
const officeRoleIds=new Set(officeRoster.map(r=>r.id));
const requestStage=Object.freeze({
 assigned:L('Assigned','مُكلّف'), implemented:L('Candidate ready','التعديل جاهز للفحص'),
 qa_passed:L('Checks passed','اجتاز الفحوص'), pr_open:L('In review','قيد المراجعة'),
 merged:L('Merged; deployment unverified','مدمج؛ النشر غير متحقق'),
 deployed:L('Deployment unverified','النشر غير متحقق'), blocked:L('Blocked','متعثر'),
});
const requestNext=Object.freeze({
 assigned:L('Wait for the implementation candidate','انتظر التعديل من فريق التنفيذ'),
 implemented:L('Run the independent acceptance checks','شغّل فحوص القبول المستقلة'),
 qa_passed:L('Prepare the candidate for independent review','جهّز التعديل للمراجعة المستقلة'),
 pr_open:L('Review the linked pull request','راجع طلب الدمج المرتبط'),
 merged:L('Verify the deployment against the merged revision','تحقّق أن النسخة المنشورة تطابق التعديل المدمج'),
 deployed:L('Confirm the deployment receipt matches the merged revision','تحقّق أن إيصال النشر يطابق التعديل المدمج'),
 blocked:L('Inspect the linked run and resolve the reported blocker','افحص التشغيل المرتبط وعالج سبب التعثر'),
});
function linkedProgress(ticket) {
 if(!text(ticket?.assignment_id,64)||!Object.hasOwn(requestStage,ticket?.state))return null;
 const verified=ticket.state==='deployed'&&ticket.release_verified===1&&Boolean(commitLink(ticket.merge_sha));
 return Object.freeze({stage:verified?L('Deployment verified','تم التحقق من النشر'):requestStage[ticket.state],
  role:officeRoleIds.has(ticket.stage_owner)?ticket.stage_owner:null,verified});
}
const unique = list => list.filter((x, i) => x && list.findIndex(y => y?.url === x.url) === i);

// Task state -> accountable owner and next action. "you" means the project owner.
function ownership(source, status, reason, paused, command) {
 if(status==='historical')return ['company-director',L('Current release satisfies this contract. Original attempt retained for audit.','الإصدار الحالي يحقق شروط المهمة. المحاولة الأصلية محفوظة للمراجعة.')];
 if(status==='transferred')return ['company-director',L('Follow the director assignment','تابع التكليف لدى المدير العام')];
 if(source==='intake' && routineRequest(command)){
  if(status==='needs_scope')return ['company-director',L('Review at the next director cycle','يراجعه المدير العام في الدورة التالية')];
  if(status==='inspected')return ['company-director',L('Reviewed in the linked cycle. No permission changed.','تمت المراجعة في الدورة المرتبطة دون تغيير الصلاحيات.')];
 }
 if (source === 'intake') {
  if (status === 'needs_scope') return ['you', L('Add scope to this request so the product owner can write a contract', 'حدّد نطاق هذا الطلب ليكتب مالك المنتج عقده')];
  if (status === 'paused') return ['you', L('Resume the request when ready', 'استأنف الطلب عندما تكون جاهزاً')];
  if (status === 'inspected') return ['product-owner', L('Inspection recorded; no action needed', 'سُجّل الفحص؛ لا إجراء مطلوب')];
  return ['product-owner', L('Inspect the request and write one low-risk contract', 'افحص الطلب واكتب عقداً واحداً منخفض المخاطر')];
 }
 if (paused && ['queued', 'running'].includes(status)) return ['you', L('Engineering is paused; resume it to continue', 'التشغيل الهندسي متوقف؛ استأنفه للمتابعة')];
 if (status === 'queued') return ['implementation-lead', L('Picked up by the next scheduled queue run', 'يلتقطها تشغيل القائمة المجدول التالي')];
 if (status === 'running') return ['frontend-engineer', L('Implementation in progress in the linked run', 'التنفيذ جارٍ في التشغيل المرتبط')];
 if (status === 'paused') return ['you', L('Resume the task from the dashboard', 'استأنف المهمة من لوحة التحكم')];
 if (status === 'verify_release') return ['release-verifier', L('Confirm the deployment receipt matches the merged revision','تحقّق أن إيصال النشر يطابق التعديل المدمج')];
 if (status === 'verified') return ['release-verifier', L('Shipped; confirm the deployed revision', 'تم الشحن؛ تأكد من النسخة المنشورة')];
 const why = text(reason, 80);
 if(status==='blocked'&&/^(?:all_routes_unavailable:|local_generation_failed:)/.test(reason??''))return ['product-owner',L('Capacity or local generation failed; re-evaluate on an eligible director cycle','تعذر توفير السعة أو التوليد المحلي؛ إعادة التقييم في دورة المدير المؤهلة')];
 return ['maintenance-engineer', why === 'attempts_exhausted'
  ? L('Three attempts failed; rebase on current main and revalidate', 'فشلت ثلاث محاولات؛ أعد التأسيس على main الحالي وأعد التحقق')
  : L('Diagnose the block' + (why ? ': ' + why : ''), 'شخّص سبب التعثر' + (why ? ': ' + why : ''))];
}

export function buildAssignments(tasks = [], intake = [], {paused = false} = {}) {
 const rows = [
  ...(Array.isArray(tasks) ? tasks : []).map(t => ({...t, source: 'task', title: text(t.kind, 120)})),
  ...(Array.isArray(intake) ? intake : []).map(t => ({...t, source: 'intake', title: text(t.command, 160)})),
 ].filter(t => text(t.id, 64) && text(t.status, 20));
 const representedDirectorIds=new Set();
 const directorIds=new Set(rows.filter(t=>t.source==='task'&&t.director_assignment===1&&t.status!=='verified'&&t.status!=='historical').map(t=>t.id));
 return rows.map(t => {
  let [fallback, next] = ownership(t.source, t.status, t.reason, paused,t.command);
  const tagged=t.source==='intake'&&officeRoster.some(r=>t.command?.endsWith('\n(@'+r.id+')'));
  const ticket=t.request;
  const progress=tagged?linkedProgress(ticket):null;
  if(tagged && ['queued','needs_scope'].includes(t.status)){
   fallback='company-director';
   next=L('Awaiting director review','بانتظار مراجعة المدير العام');
   if(ticket?.state==='qualification_required'){
    fallback='solution-architect';
    next=L('Define a bounded contract and independent tests before coding','تحديد نطاق التنفيذ واختبار مستقل قبل البرمجة');
   }else if(ticket?.state==='owner_review'){
    fallback='you'; next=L('Reserved decision requires owner review','القرار محجوز للمالك ويحتاج مراجعته');
   }else if(ticket)next=L('Director review · '+ticket.state,'قرار الإدارة · '+ticket.state);
  }
  // A verified linked release closes the request projection. Keep the original
  // request and evidence in history, without pretending the request itself shipped.
  const linkedOpen=progress&&!progress.verified&&['queued','transferred'].includes(t.status);
  const status=progress?.verified?'transferred':linkedOpen?(ticket.state==='blocked'?'blocked':'linked'):t.status;
  if(linkedOpen){
   representedDirectorIds.add(ticket.assignment_id);
   fallback=progress.role??'company-director';
   next=requestNext[ticket.state];
  }
  if(progress?.verified){
   fallback=progress.role??'release-verifier';
   next=L('Linked delivery verified; no further action','تم التحقق من التسليم المرتبط؛ لا إجراء مطلوب');
  }
  const owner = status === 'running' && officeRoster.some(r=>r.id===t.stage_owner) ? t.stage_owner : fallback;
  let recorded=null;
  try{recorded=JSON.parse(text(t.evidence,16000)??'null');}catch{}
  const evidence = unique([prLink(t.pr), commitLink(t.merge_sha), runLink(t.run_id), urlLink(t.evidence),runLink(t.proofRun),runLink(ticket?.review_run),runLink(ticket?.run_id),prLink(ticket?.pr),commitLink(ticket?.merge_sha),urlLink(text(recorded?.qaRun,200)),urlLink(text(recorded?.run,200)),urlLink(text(recorded?.runUrl,200)),urlLink(text(recorded?.review?.run,200))]);
  return Object.freeze({id: text(t.id, 64), ...(tagged?{requestId:t.id,...(progress?{progress}:{})}:{}), source: t.source, title: t.title ?? text(t.id, 64), status: text(status, 20), owner, next,
   reason: text(t.reason, 80), evidence, requestedAt: int(t.requested_at), shipped: t.status === 'verified' && Boolean(t.merge_sha)});
 }).filter(a=>a.source!=='task'||!directorIds.has(a.id)||!representedDirectorIds.has(a.id))
  .sort((a, b) => b.requestedAt - a.requestedAt);
}

// No rows means the qualification state was never recorded: not verified.
export function qualificationOf(rows) {
 const known = new Set(officeRoster.map(r => r.id));
 const listed = (Array.isArray(rows) ? rows : []).filter(r => known.has(r?.role_id));
 return new Map(listed.map(r => [r.role_id, Number(r.qualified) === 1 ? 'qualified' : 'not_qualified']));
}

export function cloudQuota(budgetRows, caps) {
 return (caps ?? []).map(cap => {
  const row = (budgetRows ?? []).find(b => b?.provider === cap.provider && b?.model === cap.model) ?? {};
  const requests = int(row.requests), tokens = int(row.tokens);
  return Object.freeze({provider: cap.provider, model: cap.model, requests, requestCap: cap.requests, tokens, tokenCap: cap.tokens,
   exhausted: requests >= cap.requests || tokens >= cap.tokens * 0.98});
 });
}

export function officeState({qualifiedRows = [], activity = [], paused = false, tasks = [], intake = [], budget = [], caps = [], publications = [], now = Math.floor(Date.now() / 1000)} = {}) {
 const known = new Set(officeRoster.map(r => r.id));
 // Lane activity may carry retired-merged role ids; attribute it to the
 // essential owner so live work is visible on the 16-role roster.
 const feed = (Array.isArray(activity) ? activity : []).filter(a => known.has(a?.role_id)).map(a => ({
  id: int(a.id), role_id: resolveRole(a.role_id) ?? a.role_id, run_id: text(a.run_id, 40), task: text(a.task, 120), phase: text(a.phase, 20), state: text(a.state, 20),
  summary: text(a.summary, 280), route: text(a.route, 60), tokens: a.tokens == null ? null : int(a.tokens), started_at: int(a.started_at),
  ended_at: a.ended_at == null ? null : int(a.ended_at), url: runLink(a.run_id)?.url ?? null,
 })).sort((a, b) => b.started_at - a.started_at || b.id - a.id);
 const qualification = qualificationOf(qualifiedRows);
 const verified = qualification.size > 0;
const assignments = buildAssignments(tasks, intake, {paused}).map(a => Object.freeze({...a, ownerQualified: a.owner === 'you' || qualification.get(a.owner) === 'qualified', ...(a.progress ? {progress:Object.freeze({...a.progress,qualified:Boolean(a.progress.role&&qualification.get(a.progress.role)==='qualified')})} : {})}));
 const open = assignments.filter(a => !['verified', 'inspected', 'historical', 'transferred'].includes(a.status));
 const colleagues = activeOfficeRoster.map(role => {
  const profile = roleProfiles.find(p => p.id === role.id);
  const last = feed.find(a => a.role_id === role.id) ?? null;
  const lastExecution = feed.find(a => a.role_id === role.id && a.phase && a.phase !== 'qualify') ?? null;
  const q = qualification.get(role.id) ?? 'not_verified';
  const mine = open.filter(a => a.owner === role.id);
  const fresh = lastExecution && now - (lastExecution.ended_at ?? lastExecution.started_at) < recent;
  // A qualification request clears once the role is admitted, and expires after a week.
  const asking = last?.state === 'needs_owner' && !(last.phase === 'qualify' && q === 'qualified') && now - (last.ended_at ?? last.started_at) < 7 * 24 * 3600;
  const blockedTask = mine.find(a => a.status === 'blocked');
  let status = 'available', current = null, evidence = null;
  if (lastExecution?.state === 'running' && now - lastExecution.started_at < staleAfter) { status = 'running'; current = {task: lastExecution.task, phase: lastExecution.phase, url: lastExecution.url}; }
  else if (asking) { status = 'waiting'; current = {task: last.summary, phase: last.phase, url: last.url}; }
  else if (blockedTask) { status = 'blocked'; current = {task: blockedTask.title, assignment: blockedTask.id, url: blockedTask.evidence[0]?.url ?? null}; }
  // Fresh finished work outranks a standing assignment, so completed lanes
  // are visible instead of being masked by an older assigned task.
  else if (lastExecution?.state === 'done' && fresh) { status = 'completed'; evidence = {summary: lastExecution.summary ?? lastExecution.task, url: lastExecution.url}; }
  else if (mine.length) { status = 'assigned'; current = {task: mine[0].title, assignment: mine[0].id, url: mine[0].evidence[0]?.url ?? null}; }
  else if (q === 'not_verified') status = 'not_verified';
  else if (q === 'not_qualified') status = 'needs_qualification';
  else if ((lastExecution?.state === 'running' || lastExecution?.state === 'failed') && fresh) { status = 'blocked'; current = {task: lastExecution.state === 'running' ? 'stalled' : lastExecution.summary, phase: lastExecution.phase, url: lastExecution.url}; }
  const qualificationTask = q === 'qualified' ? null : L(`Run the free agent team workflow with qualify-wave ${role.wave}`, `شغّل مسار فريق الوكلاء بخيار qualify-wave ${role.wave}`);
  // Qualification outcomes are not evidence of completed delivery.
  const outcomes = feed.filter(a => a.role_id === role.id && a.phase && a.phase !== 'qualify' &&
   ['done','failed'].includes(a.state) && a.ended_at != null && a.ended_at <= now && now - a.ended_at < 7 * recent);
  const completed = outcomes.filter(a => a.state === 'done').length;
  const performance = Object.freeze({source:'office-activity-sample',windowDays:7,samples:outcomes.length,
   completed,failed:outcomes.length-completed,lastOutcome:outcomes[0]?.url ?? null,
   next: q !== 'qualified' ? 'qualify' : !outcomes.length ? 'needs_execution_evidence' : outcomes[0].state === 'failed' ? 'review_failure' : 'monitor'});
  return Object.freeze({id: role.id, team: role.team, wave: role.wave, execution: role.execution, title: role.title, titleAr: role.titleAr,
   charter: role.charter, charterAr: role.charterAr, practice:skillFor(role.id), reportsTo:reportsTo(role), profile, mandate: leadership[role.id] ?? null, performance, qualification: q, status, current, evidence, qualificationTask,
   assignments: mine.map(a => a.id), last});
 });
 const count = s => colleagues.filter(c => c.status === s).length;
 // Research publications ship outside the queue/director tables; their
 // deployed proposals are shipped work too, deduplicated by gap/PR/commit.
 const shippedKeys = new Set();
 const shipped = [...assignments.filter(a => a.shipped),
  ...(Array.isArray(publications) ? publications : []).filter(p => text(p?.gap, 120)).map(p => Object.freeze({
   id: 'research:' + text(p.gap, 120), source: 'research', title: text(p.gap, 120), status: 'verified',
   owner: 'release-verifier', next: L('Shipped by the research lanes; deployment verified', 'شحنته مسارات البحث وتم التحقق من النشر'),
   reason: null, evidence: unique([prLink(p.pr), commitLink(p.merge_sha), runLink(p.run_id)]),
   requestedAt: int(p.last_seen), shipped: true }))]
  .filter(a => { const k = a.evidence.find(e => e.kind !== 'run')?.url ?? a.id; if (shippedKeys.has(k)) return false; shippedKeys.add(k); return true; })
  .sort((a, b) => b.requestedAt - a.requestedAt);
 const lastActivityAt = feed.reduce((m, a) => Math.max(m, a.ended_at ?? a.started_at), 0) || null;
 const recentActivity = feed.filter(a => a.phase !== 'qualify' && now - (a.ended_at ?? a.started_at) < 3600).length;
 const quota = cloudQuota(budget, caps);
 return Object.freeze({
  generatedAt: new Date(now * 1000).toISOString(), lastActivityAt: lastActivityAt ? new Date(lastActivityAt * 1000).toISOString() : null,
  activityStale: !lastActivityAt || now - lastActivityAt > 3600, paused: Boolean(paused), colleagues, assignments, shipped,
  stats: Object.freeze({running: count('running'), waiting: count('waiting'), blocked: count('blocked'), assigned: count('assigned'),
   waitingOnYou: assignments.filter(a => a.owner === 'you').length + count('waiting'),
   qualified: colleagues.filter(c => c.qualification === 'qualified').length, roles: colleagues.length, qualificationVerified: verified,
   shipped: shipped.length, recentActivity, openTasks: open.length, tokensToday: quota.reduce((n, q) => n + q.tokens, 0), cloudExhausted: quota.length > 0 && quota.every(q => q.exhausted)}),
  quota, feed: feed.slice(0, 30),
 });
}

export const EXPOSES_EVIDENCE = true;

export function officeHealth(state, lang) {
  const verdict = (() => {
    if (!state) return 'unverified';
    if (state.paused) return 'paused';
    if (Array.isArray(state.assignments) && state.assignments.some(a => a.status === 'blocked')) return 'blocked';
    if (Array.isArray(state.assignments) && state.assignments.some(a => a.status === 'running' || a.status === 'assigned')) return 'active';
    return 'idle';
  })();

  const labelEn = {
    paused: 'Paused',
    blocked: 'Blocked',
    active: 'Active',
    idle: 'Idle',
    unverified: 'Unverified'
  };
  const labelAr = {
    paused: 'متوقف',
    blocked: 'محجوب',
    active: 'نشط',
    idle: 'خامل',
    unverified: 'غير موثّق'
  };
  const label = lang === 'ar' ? (labelAr[verdict] || labelAr.unverified) : (labelEn[verdict] || labelEn.unverified);
  return Object.freeze({ verdict, label });
}

export function assignmentSummary(state, lang) {
  const labelMap = { en: 'unverified', ar: 'غير مُتحقق' };
  if (!state) return Object.freeze({ total: 0, running: 0, blocked: 0, completed: 0, label: labelMap[lang] ?? labelMap.en });
  const assignments = Array.isArray(state.assignments) ? state.assignments : [];
  let total = assignments.length;
  let running = 0, blocked = 0, completed = 0;
  for (const a of assignments) {
    if (a.status === 'running') running++;
    else if (a.status === 'blocked') blocked++;
    else if (a.status === 'completed') completed++;
  }
  return Object.freeze({ total, running, blocked, completed, label: labelMap[lang] ?? labelMap.en });
}

export function assignmentTimeline(rows) {
  const input = Array.isArray(rows) ? rows : [];
  const processed = input.map(r => Object.freeze({
    id: r.id ?? r.task ?? null,
    status: r.status ?? 'unknown',
    startedAt: r.started_at ?? null
  }));
  const sorted = processed.slice().sort((a, b) => {
    if (a.startedAt === null) return 1;
    if (b.startedAt === null) return -1;
    return a.startedAt - b.startedAt;
  });
  return Object.freeze(sorted);
}

export function pausedLabel(paused, lang) {
  if (lang === 'ar') {
    return paused ? 'متوقف' : 'جارٍ التشغيل';
  }
  return paused ? 'Paused' : 'Running';
}

export function blockedAssignments(rows) {
  const list = Array.isArray(rows) ? rows : [];
  return Object.freeze(list.filter(r => r.status === 'blocked'));
}

export function completedAssignments(rows) {
  const filtered = (Array.isArray(rows) ? rows : []).filter(r => r?.status === 'completed');
  return Object.freeze(filtered);
}

export function officeBoard(state, lang) {
  const health = officeHealth(state, lang);
  const summary = assignmentSummary(state, lang);
  return Object.freeze({
    verdict: health.verdict,
    label: health.label,
    total: summary.total,
    blocked: summary.blocked,
    running: summary.running,
  });
}

export function renderOfficeState(state = {}) {
  const ev = state.evidence ?? null;
  const verified = Boolean(ev && typeof ev === 'object' && ev.source && ev.timestamp);
  const label = verified
    ? L('Evidence verified', 'تم التحقق من الدليل')
    : L('Unverified', 'غير متحقق');
  return `<section data-badp-maintenance="status-evidence"><span lang="ar" dir="rtl">${label.ar}</span> · ${label.en}</section>`;
}

export function officeAttentionBoard(state, lang) {
  const board = officeBoard(state, lang);
  const assignments = Array.isArray(state?.assignments) ? state.assignments : [];
  const blocked = assignments.filter(a => a?.status === 'blocked').length;
  const running = assignments.filter(a => a?.status === 'running').length;
  const attention = blocked > 0;
  const label = `لوحة الانتباه · Attention Board`;
  return Object.freeze({
    verdict: board.verdict,
    blocked,
    running,
    attention,
    label,
  });
}

export function officeLoadBoard(state, lang) {
  const assignments = Array.isArray(state?.assignments) ? state.assignments : [];
  const total = assignments.length;
  const running = assignments.filter(a => a?.status === 'running').length;
  const load = running > 0 ? 'busy' : 'idle';
  const label = running > 0 
    ? (lang === 'ar' ? 'مشغول' : 'Busy') 
    : (lang === 'ar' ? 'خامل' : 'Idle');
  return Object.freeze({
    total,
    running,
    load,
    label
  });
}

export function officeClearBoard(state, lang) {
  const board = officeBoard(state, lang);
  const assignments = Array.isArray(state?.assignments) ? state.assignments : [];
  const blocked = assignments.filter(a => a?.status === 'blocked').length;
  const clear = blocked === 0 && state != null;
  const label = board.label;
  return Object.freeze({ blocked, clear, label });
}

export function officePausedBoard(state, lang) {
  const paused = (state && typeof state.paused === 'boolean') ? state.paused : null;
  const verdict = officeHealth(state, lang).verdict;
  const label = lang === 'ar'
    ? (verdict === 'paused' ? 'متوقف' : verdict === 'unverified' ? 'غير موثق' : verdict === 'blocked' ? 'محظور' : verdict === 'active' ? 'نشط' : 'خامل')
    : (verdict === 'paused' ? 'Paused' : verdict === 'unverified' ? 'Unverified' : verdict === 'blocked' ? 'Blocked' : verdict === 'active' ? 'Active' : 'Idle');
  return Object.freeze({ paused, verdict, label });
}

export function officeRunningBoard(state, lang) {
  const assignments = Array.isArray(state?.assignments) ? state.assignments : [];
  const total = assignments.length;
  const running = assignments.filter(a => a?.status === 'running').length;
  const percent = total > 0 ? Math.round((running / total) * 100) : null;
  const label = lang === 'ar' ? 'لوحة التشغيل · Running Board' : 'Running Board · لوحة التشغيل';
  return Object.freeze({ total, running, percent, label });
}

export function officeAssignmentBoard(state, lang) {
  const board = officeBoard(state, lang);
  const total = board.total ?? 0;
  const blocked = board.blocked ?? 0;
  const running = board.running ?? 0;
  const clear = total > 0 && blocked === 0;
  const label = board.label;
  return Object.freeze({ total, blocked, running, clear, label });
}

export function officeBlockedShareBoard(state, lang) {
  const assignments = Array.isArray(state?.assignments) ? state.assignments : [];
  const total = assignments.length;
  const blocked = assignments.filter(a => a?.status === 'blocked').length;
  const percent = total > 0 ? Math.round((blocked / total) * 100) : null;
  const label = lang === 'ar' ? 'لوحة الحصة المحظورة · Blocked Share Board' : 'Blocked Share Board · لوحة الحصة المحظورة';
  return Object.freeze({ total, blocked, percent, label });
}

export function officeClearShareBoard(state, lang) {
  const board = officeBoard(state, lang);
  const total = board.total ?? 0;
  const blocked = board.blocked ?? 0;
  const clear = total - blocked;
  const percent = total > 0 ? Math.round((clear / total) * 100) : null;
  const label = lang === 'ar' ? 'لوحة الحصة الواضحة · Clear Share Board' : 'Clear Share Board · لوحة الحصة الواضحة';
  return Object.freeze({ total, clear, percent, label });
}

export function officeRunningShareBoard(state, lang) {
  const assignments = Array.isArray(state?.assignments) ? state.assignments : [];
  const total = assignments.length;
  const running = assignments.filter(a => a?.status === 'running').length;
  const percent = total > 0 ? Math.round((running / total) * 100) : null;
  const label = lang === 'ar' ? 'لوحة المشاركة التشغيلية · Running Share Board' : 'Running Share Board · لوحة المشاركة التشغيلية';
  return Object.freeze({ total, running, percent, label });
}
export function officeBlockedPercentBoard(state, lang) {
  const assignments = Array.isArray(state?.assignments) ? state.assignments : [];
  const total = assignments.length;
  const blocked = assignments.filter(a => a?.status === 'blocked').length;
  const percent = total > 0 ? Math.round((blocked / total) * 100) : null;
  const label = lang === 'ar' ? 'لوحة الحصة المحظورة · Blocked Share Board' : 'Blocked Share Board · لوحة الحصة المحظورة';
  return Object.freeze({ total, blocked, percent, label });
}

// New export per contract: clear percent board
export function officeClearPercentBoard(state, lang) {
  const board = officeBoard(state, lang);
  const total = board.total ?? 0;
  const blocked = board.blocked ?? 0;
  const clear = total - blocked;
  const percent = total > 0 ? Math.round((clear / total) * 100) : null;
  const label = lang === 'ar' ? 'لوحة الحصة الواضحة · Clear Share Board' : 'Clear Share Board · لوحة الحصة الواضحة';
  return Object.freeze({ total, clear, percent, label });
}