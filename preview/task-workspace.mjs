import {buildAssignments} from './office-state.mjs';
import {officeRoster} from './office-roster.mjs';

// Task workspace view: one readable card per engineering record. Every field
// comes from the recorded row. A test, review, deployment or preview is shown
// only when the recorded evidence states it; anything else is "unverified".
const liveHost = 'https://badp-r1-preview.bmkamel.workers.dev';
const L = (en, ar) => Object.freeze({en, ar});
export const taskStages = Object.freeze(['request', 'queued', 'build', 'review', 'deployed']);
const stageNames = {
 request: L('Request', 'الطلب'), queued: L('Queued', 'في الانتظار'), build: L('Build and test', 'التنفيذ والاختبار'),
 review: L('Review and CI', 'المراجعة وCI'), deployed: L('Deployed', 'تم النشر'), blocked: L('Blocked', 'متعذرة'), paused: L('Paused', 'متوقفة'),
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
 if (row.source === 'intake') key = row.status === 'inspected' ? 'queued' : row.status === 'paused' ? 'paused' : 'request';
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
  const failed = items.some(i => !['passed', 'not-applicable'].includes(i.result));
  return Object.freeze({state: failed ? 'failed' : 'passed', items, url: null});
 }
 if (failureRun) return Object.freeze({state: 'failed', items, url: failureRun});
 return Object.freeze({state: 'unverified', items, url: null});
}

export function taskWorkspace({tasks = [], intake = [], paused = false} = {}) {
 const source = new Map([...(Array.isArray(tasks) ? tasks : []), ...(Array.isArray(intake) ? intake : [])].map(r => [r?.id, r]));
 return buildAssignments(tasks, intake, {paused}).map(a => {
  const row = {...source.get(a.id), source: a.source};
  const data = parse(row.evidence);
  const failureRun = row.status === 'blocked' || row.reason === 'workflow_failure' ? a.evidence.find(e => e.kind === 'run' && e.url === text(row.evidence, 200))?.url ?? null : null;
  const deployment = data?.deployment;
  const sha = typeof deployment?.sourceSha === 'string' && /^[a-f0-9]{40}$/u.test(deployment.sourceSha) ? deployment.sourceSha : null;
  const deployed = row.status === 'verified' && deployment?.status === 'verified' && deployment.healthEndpoint === liveHost + '/api/health' && sha !== null && (!row.merge_sha || row.merge_sha === sha);
  return Object.freeze({
   id: a.id, source: a.source, status: a.status, title: a.title, active: activeStatuses.has(a.status),
   owner: ownerOf(a.owner), next: a.next, stage: stageOf(row), tests: testsOf(row, data, failureRun),
   review: data?.independentReview?.status === 'passed' ? 'passed' : data?.independentReview?.status === 'failed' ? 'failed' : 'unverified',
   deployment: Object.freeze({state: deployed ? 'verified' : 'unverified', sha: deployed ? sha : null}),
   preview: deployed ? liveHost + '/' : null, evidence: a.evidence,
  });
 });
}
