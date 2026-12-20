// BADP learning loop: a child growing daily (owner vision 2026-12-19).
// Persisted lessons already live in D1 reliability_lessons (fixed trusted
// text, recalled into prompts by reliability.mjs). This module adds the
// missing growth layer: prompt/model/task scoring with denominators, a
// curriculum that raises difficulty only on evidence, daily growth
// metrics, a bilingual self-review, lesson retrieval into the next task
// brief, and the Unsloth fine-tuning gate for later. Pure and bounded;
// unknown stays unverified, no percentages without denominators.
import { lessonFor, REJECTION_TAXONOMY } from './reliability.mjs';

// Feature waves are feature-, feature2-, feature3-, feature4-, feature5-:
// every wave is substantive tier-2 work. Matching only 'feature-' demoted
// later waves to label value and let them bypass the curriculum gate.
export const isFeatureTaskId = (id) => /(?:^|-)feature\d*-/u.test(String(id ?? ''));
export const taskTier = (task) => isFeatureTaskId(task?.id) ? 2 : 1;

const rows = (events) => (Array.isArray(events) ? events : [])
  .filter((e) => e && typeof e === 'object');

function scoreGroup(list) {
  const attempts = list.length;
  const published = list.filter((e) => e.outcome === 'published').length;
  const rejected = list.filter((e) => e.outcome === 'rejected').length;
  return Object.freeze({
    attempts, published, rejected,
    publishRate: attempts ? published / attempts : null,
    verdict: attempts < 3 ? 'insufficient_evidence'
      : published / attempts >= 0.5 ? 'strong' : 'needs_coaching',
  });
}
// Score by model, lane (task type) and prompt version from attempt events
// {model,lane,promptVersion,outcome:'published'|'rejected'|'held'}.
export function scoreboard(events = []) {
  const by = (key) => {
    const groups = {};
    for (const e of rows(events)) {
      const k = typeof e[key] === 'string' && e[key] ? e[key] : 'unknown';
      (groups[k] ??= []).push(e);
    }
    return Object.freeze(Object.fromEntries(
      Object.entries(groups).map(([k, v]) => [k, scoreGroup(v)])));
  };
  return Object.freeze({
    overall: scoreGroup(rows(events)),
    byModel: by('model'), byLane: by('lane'), byPromptVersion: by('promptVersion'),
  });
}
// Curriculum: difficulty rises only on sustained evidence, never on hope.
// L1 label/summary tasks, L2 feature tasks, L3 multi-file engineering,
// L4 factory/multi-repo. Regression drops a level instead of stalling.
export function curriculumLevel({ sustainedDays = 0, publishRate = null, attempts = 0 } = {}) {
  let level = 1, reason = 'start_with_concrete_small_tasks';
  if (attempts >= 10 && publishRate !== null && publishRate >= 0.3) {
    level = 2; reason = 'feature_tasks_unlocked_by_evidence';
  }
  if (sustainedDays >= 3 && publishRate !== null && publishRate >= 0.5) {
    level = 3; reason = 'multi_file_unlocked_by_sustained_production';
  }
  if (sustainedDays >= 7 && publishRate !== null && publishRate >= 0.6) {
    level = 4; reason = 'factory_multi_repo_unlocked_by_week_of_production';
  }
  if (attempts >= 10 && publishRate !== null && publishRate < 0.15) {
    level = Math.max(1, level - 1); reason = 'regressed_coach_before_harder_tasks';
  }
  return Object.freeze({ level, reason,
    label: Object.freeze({
      en: `Curriculum level ${level}`, ar: `مستوى المنهج ${level}` }) });
}
export const tasksForLevel = (tasks, level) =>
  (Array.isArray(tasks) ? tasks : []).filter((t) => taskTier(t) <= Math.max(1, level));
// Daily growth evidence: publications, rejections, distinct lessons.
export function dailyGrowth(events = []) {
  const byDay = {};
  for (const e of rows(events)) {
    const day = String(e.at ?? '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) continue;
    const d = (byDay[day] ??= { published: 0, rejected: 0, lessons: new Set() });
    if (e.outcome === 'published' || e.type === 'bot_publication') d.published++;
    if (e.outcome === 'rejected') {
      d.rejected++;
      if (e.category && Object.hasOwn(REJECTION_TAXONOMY, e.category)) d.lessons.add(e.category);
    }
  }
  const days = Object.keys(byDay).sort();
  const out = Object.fromEntries(days.map((day) => [day, Object.freeze({
    published: byDay[day].published, rejected: byDay[day].rejected,
    lessonsLearned: byDay[day].lessons.size })]));
  const sustainedDays = days.filter((d) => out[d].published >= 1).length;
  return Object.freeze({ byDay: Object.freeze(out), sustainedDays,
    verdict: sustainedDays >= 3 ? 'growing_daily'
      : days.length ? 'early_growth_not_sustained' : 'no_evidence' });
}
// Bilingual self-review the team writes about itself each day.
export function selfReview(events = [], lang = 'en') {
  const growth = dailyGrowth(events);
  const scores = scoreboard(events);
  const ar = lang === 'ar';
  const lines = [
    ar ? `النشر الكلي: ${scores.overall.published} من ${scores.overall.attempts} محاولة`
       : `Published ${scores.overall.published} of ${scores.overall.attempts} attempts`,
    ar ? `أيام إنتاج مستدام: ${growth.sustainedDays}`
       : `Sustained production days: ${growth.sustainedDays}`,
    ar ? `الحكم: ${growth.verdict}` : `Verdict: ${growth.verdict}`,
  ];
  const weak = Object.entries(scores.byLane)
    .filter(([, s]) => s.verdict === 'needs_coaching').map(([k]) => k);
  if (weak.length) lines.push(ar
    ? `مسارات تحتاج تدريباً: ${weak.join('، ')}`
    : `Lanes needing coaching: ${weak.join(', ')}`);
  return Object.freeze({ verdict: growth.verdict, lines: Object.freeze(lines) });
}
// Memory retrieval into the next task: fixed lessons only (never raw model
// text), bounded, attached to the brief the implementer actually reads.
export function taskBriefWithLessons(task, lessons = []) {
  const clean = (Array.isArray(lessons) ? lessons : [])
    .filter((l) => l && Object.hasOwn(REJECTION_TAXONOMY, l.category)).slice(0, 3);
  const block = clean.length
    ? '\nLessons from our own past rejections (apply them):\n' +
      clean.map((l) => `- [${l.category}] ${lessonFor(l.category)}`).join('\n')
    : '';
  return Object.freeze({
    taskId: task?.id ?? null, tier: taskTier(task),
    objective: String(task?.objective ?? '') + block,
    lessonsApplied: clean.length,
  });
}
// Unsloth later: fine-tune only on enough accepted/rejected pairs with a
// held-out set; core Apache-2.0 only, Studio/AGPL never embedded.
export function unslothReadiness({ acceptedPairs = 0, rejectedPairs = 0, heldOut = 0 } = {}) {
  const ready = acceptedPairs >= 50 && rejectedPairs >= 50 && heldOut >= 20;
  return Object.freeze({ ready,
    verdict: ready ? 'ready_for_held_out_eval' : 'collect_more_pairs_first',
    needed: Object.freeze({
      acceptedPairs: Math.max(0, 50 - acceptedPairs),
      rejectedPairs: Math.max(0, 50 - rejectedPairs),
      heldOut: Math.max(0, 20 - heldOut) }),
    licenceGate: 'unsloth-core-apache-2.0-only; studio-agpl-never-embedded' });
}
// Daily value target (owner: each day equals a year of work). Measured by
// merged bot work/value only: feature publication = 3 value, label = 1.
// Targets rise with curriculum level; parallel capacity is cycles x lanes.
export const DAILY_TARGETS = Object.freeze({ 1: 3, 2: 9, 3: 18, 4: 30 });
export function dailyValue(events = [], { level = 1, cyclesPerDay = 48, lanesPerCycle = 3 } = {}) {
  const pubs = rows(events).filter((e) => e.outcome === 'published' || e.type === 'bot_publication');
  const value = pubs.reduce((sum, e) => sum + (isFeatureTaskId(e.taskId ?? e.gap) ? 3 : 1), 0);
  const target = DAILY_TARGETS[Math.min(4, Math.max(1, level))] ?? 3;
  return Object.freeze({
    publications: pubs.length, value, target,
    laneSlotsPerDay: cyclesPerDay * lanesPerCycle,
    verdict: value >= target ? 'year_day_achieved'
      : value > 0 ? 'growing_below_target' : 'no_merged_bot_value',
    label: Object.freeze({
      en: `Merged bot value ${value} of daily target ${target}`,
      ar: `قيمة عمل البوت المدمج ${value} من الهدف اليومي ${target}` }),
  });
}
