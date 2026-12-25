import {buildAssignments} from './office-state.mjs';
import {officeRoster} from './office-roster.mjs';

// Task workspace view: one readable card per engineering record. Every field
// comes from the recorded row. A test, review, deployment or preview is shown
// only when the recorded evidence states it; anything else is "unverified".
const liveHost = 'https://badp-r1-preview.bmkamel.workers.dev';
const L = (en, ar) => Object.freeze({en, ar});
export const taskStages = Object.freeze(['request', 'queued', 'build', 'review', 'deployed']);
const stageNames = {
 historical:L('Past attempt','محاولة سابقة'),transferred:L('Transferred','أُحيلت للمدير'),request: L('Request', 'الطلب'), queued: L('Queued', 'في الانتظار'), build: L('Build and test', 'التنفيذ والاختبار'),
 review: L('Review and CI', 'المراجعة وCI'), inspected: L('Inspected, no change needed', 'تم الفحص، لا تغيير مطلوب'), deployed: L('Deployed', 'تم النشر'), blocked: L('Blocked', 'متعذرة'), paused: L('Paused', 'متوقفة'),
};
const activeStatuses = new Set(['queued', 'running', 'paused', 'blocked', 'needs_scope']);
const text = (v, max) => typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null;

function parse(value) {
 if (typeof value !== 'string' || !value.trim().startsWith('{')) return null;
 try { const data = JSON.parse(value); return data && typeof data === 'object' && !Array.isArray(data) ? data : null; } catch { return null; }
}

function ownerOf(id) {
 if (id === 'you') return Object.freeze({id, en: 'You (project owner)', ar: 'أنت (مالك المشروع)'});
 const role = officeRoster.find(r => r.id === id);
 return Object.freeze({id, en: role?.title ?? id, ar: role?.titleAr ?? id});
}

function stageOf(row) {
 let key;
 if (row.source === 'intake') key = row.status === 'inspected' ? 'inspected' : row.status === 'paused' ? 'paused' : 'request';
 else if (['historical','transferred'].includes(row.status)) key=row.status;
 else if (row.status === 'verified') key = 'deployed';
 else if (row.status === 'blocked' || row.status === 'paused') key = row.status;
 else if (row.status === 'running') key = row.pr ? 'review' : 'build';
 else key = 'queued';
 const step = taskStages.indexOf(key) + 1;
 return Object.freeze({key, step: step || null, of: taskStages.length, ...stageNames[key]});
}

function testsOf(row, data, failureRun) {
 const recorded = data?.isolatedTests && typeof data.isolatedTests === 'object' ? data.isolatedTests : null;
 const items = recorded ? Object.entries(recorded).filter(([, v]) => typeof v === 'string').map(([name, result]) => Object.freeze({name: name.slice(0, 60), result: result.slice(0, 30)})) : [];
 if (items.length) {
  // Only an explicit failure is a failure; any unknown wording stays unverified.
  const state = items.some(i => i.result === 'failed') ? 'failed' : items.every(i => ['passed', 'not-applicable'].includes(i.result)) && items.some(i => i.result === 'passed') ? 'passed' : 'unverified';
  return Object.freeze({state, items, url: null});
 }
 if (failureRun) return Object.freeze({state: 'failed', items, url: failureRun});
 return Object.freeze({state: 'unverified', items, url: null});
}

export function taskWorkspace({tasks = [], intake = [], paused = false} = {}) {
 const source = new Map([...(Array.isArray(tasks) ? tasks : []).map(r => ['task:' + r?.id, r]), ...(Array.isArray(intake) ? intake : []).map(r => ['intake:' + r?.id, r])]);
 let latestShown = false;
 // Assignments arrive newest first, so only the newest verified deployment can still be what the host serves.
 return buildAssignments(tasks, intake, {paused}).map(a => {
  const row = {...source.get(a.source + ':' + a.id), source: a.source};
  const data = parse(row.evidence);
  const failureRun = row.status === 'blocked' ? a.evidence.find(e => e.kind === 'run' && e.url === text(row.evidence, 200))?.url ?? null : null;
  const deployment = data?.deployment;
  const sha = typeof deployment?.sourceSha === 'string' && /^[a-f0-9]{40}$/u.test(deployment.sourceSha) ? deployment.sourceSha : null;
  const deployed = row.status === 'verified' && deployment?.status === 'verified' && deployment.healthEndpoint === liveHost + '/api/health' && sha !== null && (!row.merge_sha || row.merge_sha === sha);
  const current = deployed && !latestShown;
  if (deployed) latestShown = true;
  return Object.freeze({
   id: a.id, source: a.source, status: a.status, title: a.title, active: activeStatuses.has(a.status),
   owner: ownerOf(a.owner), next: a.next, stage: stageOf(row), tests: testsOf(row, data, failureRun),
   review: data?.independentReview?.status === 'passed' ? 'passed' : data?.independentReview?.status === 'failed' ? 'failed' : 'unverified',
   deployment: Object.freeze({state: deployed ? 'verified' : 'unverified', sha: deployed ? sha : null, current}),
   preview: current ? liveHost + '/' : null, evidence: a.evidence,
  });
 });
}

export function workspaceSummary(cards) {
  if (!Array.isArray(cards)) {
    return Object.freeze({ total: 0, active: 0, deployed: 0, unverified: 0 });
  }
  const total = cards.length;
  let active = 0, deployed = 0, unverified = 0;
  for (const c of cards) {
    if (c?.active) active++;
    const state = c?.deployment?.state;
    if (state === 'verified') deployed++; else if (state === 'unverified') unverified++;
  }
  return Object.freeze({ total, active, deployed, unverified });
}

export function workspaceProgress(cards, lang) {
  const total = cards?.length ?? 0;
  let deployed = 0;
  for (const c of cards) {
    if (c?.deployment?.state === 'verified') deployed++;
  }
  const percent = total === 0 ? null : Math.round((deployed / total) * 100);
  const labelEn = total === 0 ? 'unverified' : `${deployed} of ${total}`;
  const labelAr = total === 0 ? 'غير مُتحقق' : `${deployed} من ${total}`;
  const label = lang === 'ar' ? labelAr : labelEn;
  return Object.freeze({ total, deployed, percent, label });
}

// Exported function to summarize deployment queue status
export function deploymentQueue(cards, lang) {
  // If cards is not an array, return zero counts and an unverified label
  if (!Array.isArray(cards)) {
    const label = lang === 'ar' ? 'غير مُتحقق' : 'unverified';
    return Object.freeze({ ready: 0, waiting: 0, label });
  }
  // Count ready (verified) and waiting (all others) deployments
  let ready = 0;
  let waiting = 0;
  for (const c of cards) {
    if (c?.deployment?.state === 'verified') {
      ready++;
    } else {
      waiting++;
    }
  }
  // Label is bilingual; default to English when not Arabic
  const label = lang === 'ar' ? 'غير مُتحقق' : 'unverified';
  return Object.freeze({ ready, waiting, label });
}

export function releaseReadiness(cards, lang) {
  // Return unverified when input is not an array or empty
  if (!Array.isArray(cards) || cards.length === 0) {
    const label = lang === 'ar' ? 'غير مُتحقق' : 'unverified';
    return Object.freeze({ verdict: 'unverified', label, total: 0, verified: 0 });
  }
  let verified = 0;
  let hasFailed = false;
  for (const c of cards) {
    const state = c?.deployment?.state;
    if (state === 'verified') verified++;
    if (state === 'failed') hasFailed = true;
  }
  const total = cards.length;
  let verdict;
  if (hasFailed) {
    verdict = 'blocked';
  } else if (verified === total) {
    verdict = 'ready';
  } else {
    verdict = 'pending';
  }
  const labelEn = `${verified} of ${total}`;
  const labelAr = `${verified} من ${total}`;
  const label = lang === 'ar' ? labelAr : labelEn;
  return Object.freeze({ verdict, label, total, verified });
}

// Added stageLabel export per contract
export function stageLabel(key, lang) {
  // Fallback to 'queued' if the key is unknown
  const entry = stageNames[key] ?? stageNames['queued'];
  // Return Arabic label for 'ar', otherwise English
  return lang === 'ar' ? entry.ar : entry.en;
}

export function deployedCount(cards) {
  if (!Array.isArray(cards)) return 0;
  let count = 0;
  for (const c of cards) {
    if (c?.deployment?.state === 'verified') count++;
  }
  return count;
}

export function activeCardCount(cards) {
  if (!Array.isArray(cards)) return 0;
  let count = 0;
  for (const c of cards) {
    if (c?.active) count++;
  }
  return count;
}

export function unverifiedCardCount(cards) {
  if (!Array.isArray(cards)) return 0;
  let count = 0;
  for (const c of cards) {
    if (c?.deployment?.state !== 'verified') count++;
  }
  return count;
}

export function stageBoard(cards, lang) {
  const arr = Array.isArray(cards) ? cards : [];
  return Object.freeze(
    taskStages.map(stage => {
      const count = arr.filter(c => {
        const key = c?.stage?.key ?? c?.stage;
        return key === stage;
      }).length;
      return Object.freeze({ stage, count, label: stageLabel(stage, lang) });
    })
  );
}

export function workspaceNextAction(cards, lang) {
  if (!Array.isArray(cards) || cards.length === 0) {
    const label = lang === 'ar' ? 'غير مُتحقق' : 'unverified';
    return Object.freeze({ action: 'unverified', label });
  }
  let anyUnverified = false;
  for (const c of cards) {
    if (c?.deployment?.state !== 'verified') { anyUnverified = true; break; }
  }
  const action = anyUnverified ? 'verify' : 'ready';
  const label = lang === 'ar' ? (action === 'ready' ? 'جاهز' : 'تحقق') : action;
  return Object.freeze({ action, label });
}

export function workspaceAttentionBoard(cards, lang) {
  if (!Array.isArray(cards)) {
    const label = lang === 'ar' ? 'غير مُتحقق' : 'unverified';
    return Object.freeze({ total: 0, verified: 0, unverified: 0, attention: false, label });
  }
  const total = cards.length;
  let verified = 0;
  for (const c of cards) {
    if (c?.deployment?.state === 'verified') verified++;
  }
  const unverified = total - verified;
  const attention = unverified > 0;
  const label = lang === 'ar' ? (attention ? 'يحتاج تحقق' : 'مُتحقق') : (attention ? 'needs attention' : 'all verified');
  return Object.freeze({ total, verified, unverified, attention, label });
}

export function workspaceStageBoard(cards, lang) {
  if (!Array.isArray(cards)) return Object.freeze([]);
  return Object.freeze(
    cards.map((c, i) => {
      const state = typeof c?.deployment?.state === 'string' && c.deployment.state !== '' ? c.deployment.state : 'unverified';
      const label = lang === 'ar'
        ? (state === 'verified' ? 'مُتحقق' : 'غير مُتحقق')
        : (state === 'verified' ? 'verified' : 'unverified');
      return Object.freeze({ index: i, state, label });
    })
  );
}

export function workspaceVerifiedBoard(cards, lang) {
  if (!Array.isArray(cards)) {
    const label = lang === 'ar' ? 'غير مُتحقق' : 'unverified';
    return Object.freeze({ total: 0, verified: 0, percent: null, label });
  }
  const total = cards.length;
  let verified = 0;
  for (const c of cards) {
    if (c?.deployment?.state === 'verified') verified++;
  }
  const percent = total === 0 ? null : Math.round((verified / total) * 100);
  const label = lang === 'ar'
    ? (total === 0 ? 'غير مُتحقق' : `${verified} من ${total} مُتحقق`)
    : (total === 0 ? 'unverified' : `${verified} of ${total} verified`);
  return Object.freeze({ total, verified, percent, label });
}

export function workspacePendingBoard(cards, lang) {
  if (!Array.isArray(cards)) {
    const label = lang === 'ar' ? 'قيد الانتظار' : 'pending';
    return Object.freeze({ total: 0, pending: 0, label });
  }
  const total = cards.length;
  let pending = 0;
  for (const c of cards) {
    if (c?.deployment?.state !== 'verified') pending++;
  }
  const label = lang === 'ar' ? 'قيد الانتظار' : 'pending';
  return Object.freeze({ total, pending, label });
}

export function workspaceBoard(cards, lang) {
  if (!Array.isArray(cards) || cards.length === 0) {
    const label = lang === 'ar' ? 'غير مُتحقق' : 'unverified';
    return Object.freeze({ total: 0, verified: 0, percent: null, verdict: 'unverified', label });
  }
  const total = cards.length;
  let verified = 0;
  for (const c of cards) {
    if (c?.deployment?.state === 'verified') verified++;
  }
  const percent = Math.round((verified / total) * 100);
  const verdict = verified === total ? 'ready' : 'pending';
  const label = lang === 'ar'
    ? (verdict === 'ready' ? 'جاهز' : verdict === 'pending' ? 'قيد الانتظار' : 'غير مُتحقق')
    : verdict;
  return Object.freeze({ total, verified, percent, verdict, label });
}

export function workspaceDeployedBoard(cards, lang) {
  const total = Array.isArray(cards) ? cards.length : 0;
  let deployed = 0;
  if (Array.isArray(cards)) {
    for (const c of cards) {
      if (c?.deployment?.state === 'verified') deployed++;
    }
  }
  const labelEn = total === 0 ? 'unverified' : `${deployed} of ${total}`;
  const labelAr = total === 0 ? 'غير مُتحقق' : `${deployed} من ${total}`;
  const label = lang === 'ar' ? labelAr : labelEn;
  return Object.freeze({ total, deployed, label });
}

export function workspaceBlockedBoard(cards, lang) {
  if (!Array.isArray(cards)) {
    const label = lang === 'ar' ? 'غير محظور' : 'unblocked';
    return Object.freeze({ total: 0, blocked: 0, clear: null, label });
  }
  const total = cards.length;
  let blocked = 0;
  for (const c of cards) {
    if (c?.deployment?.state === 'blocked') blocked++;
  }
  const clear = blocked === 0;
  const label = lang === 'ar'
    ? (clear ? 'غير محظور' : 'محظور')
    : (clear ? 'unblocked' : 'blocked');
  return Object.freeze({ total, blocked, clear, label });
}

export function workspacePendingShareBoard(cards, lang) {
  if (!Array.isArray(cards)) {
    const label = lang === 'ar' ? 'قيد الانتظار' : 'pending';
    return Object.freeze({ total: 0, pending: 0, percent: null, label });
  }
  const total = cards.length;
  let pending = 0;
  for (const c of cards) {
    const state = c?.deployment?.state;
    if (state !== 'verified' && state !== 'blocked') pending++;
  }
  const percent = total === 0 ? null : Math.round((pending / total) * 100);
  const label = lang === 'ar' ? 'قيد الانتظار' : 'pending';
  return Object.freeze({ total, pending, percent, label });
}

export function workspaceDeployedShareBoard(cards, lang) {
  if (!Array.isArray(cards)) {
    const label = lang === 'ar' ? 'غير موزع' : 'not deployed';
    return Object.freeze({ total: 0, deployed: 0, percent: null, label });
  }
  const total = cards.length;
  let deployed = 0;
  for (const c of cards) {
    if (c?.deployment?.state === 'verified') deployed++;
  }
  const percent = total === 0 ? null : Math.round((deployed / total) * 100);
  const label = lang === 'ar'
    ? (total === 0 ? 'غير موزع' : `${deployed} من ${total} موزع`)
    : (total === 0 ? 'not deployed' : `${deployed} of ${total} deployed`);
  return Object.freeze({ total, deployed, percent, label });
}

export function workspaceVerifiedShareBoard(cards, lang) {
  const total = cards?.length ?? 0;
  let verified = 0;
  for (const c of cards ?? []) {
    if (c?.deployment?.state === 'verified') verified++;
  }
  const percent = total === 0 ? null : Math.round((verified / total) * 100);
  const label = lang === 'ar' ? `${verified} من ${total}` : `${verified} of ${total}`;
  return Object.freeze({ total, verified, percent, label });
}
