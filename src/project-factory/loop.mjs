// Iterative autonomous build loop for a factory project, designed to plug
// into the existing BADP director/lanes with minimal wiring: the factory
// emits task contracts in the same shape lanes already claim (role, verifier,
// locked test, scope), and consumes lane outcomes. It never dispatches,
// merges, or deploys by itself — publication stays with the existing gate.
import { evaluatePublishGate } from './governance.mjs';

export const LOOP_STATES = ['planned', 'building', 'verifying', 'preview', 'acceptance', 'awaiting_quorum', 'done', 'deferred', 'escalated'];
export const MAX_ITERATIONS = 12;

// Turn spec tasks into lane-claimable contracts. One contract per feature,
// locked test first; owner-decision tasks are emitted as blocked, not hidden.
export function laneContracts(spec) {
  return spec.tasks.map(t => ({
    kind: 'project-factory-task',
    project: spec.slug,
    id: `${spec.slug}:${t.id}`,
    title: t.title,
    role: t.role,
    verifierRole: t.verifierRole,
    lockedTestPath: t.lockedTest.path,
    mustFailOnBase: true,
    scope: t.scope,
    blockedReason: t.requiresOwnerDecision ? 'owner_decision_required' : null,
    // Free routes only; quota exhaustion defers the lane, never bills.
    routePolicy: 'free-only-defer-on-quota',
  }));
}

export function initialLoopState(spec) {
  return { project: spec.slug, state: 'planned', iteration: 0, completedTasks: [], failures: [], previewUrl: null };
}

// Pure transition function. Events come from lanes/CI/preview; unknown or
// out-of-order events escalate instead of being silently swallowed.
export function advanceLoop(state, event = {}) {
  const next = { ...state, failures: [...state.failures], completedTasks: [...state.completedTasks] };
  if (state.state === 'done' || state.state === 'escalated') return { ...next, ignored: 'terminal_state' };
  if (event.paused) return { ...next, state: 'deferred', deferReason: 'emergency_pause_active' };
  switch (event.type) {
    case 'task_claimed':
      return { ...next, state: 'building', iteration: state.iteration + 1 };
    case 'task_verified':
      if (!event.taskId) return { ...next, state: 'escalated', escalateReason: 'verified_without_task_id' };
      next.completedTasks = [...new Set([...next.completedTasks, event.taskId])];
      return { ...next, state: 'verifying' };
    case 'ci_result':
      if (event.green) return { ...next, state: 'preview' };
      next.failures.push({ iteration: state.iteration, kind: 'ci_red', detail: event.detail ?? null });
      return bounded(next, 'ci_red');
    case 'quota_exhausted':
      // Defer, never pay. The director re-queues after quota reset.
      return { ...next, state: 'deferred', deferReason: 'free_quota_exhausted' };
    case 'preview_deployed':
      if (!event.url) return { ...next, state: 'escalated', escalateReason: 'preview_without_url' };
      return { ...next, state: 'acceptance', previewUrl: event.url };
    case 'acceptance_result':
      if (event.passed) return { ...next, state: 'awaiting_quorum' };
      next.failures.push({ iteration: state.iteration, kind: 'acceptance_failed', detail: event.detail ?? null });
      return bounded(next, 'acceptance_failed');
    case 'quorum_result': {
      const gate = evaluatePublishGate(event.gate ?? {});
      return gate.ok
        ? { ...next, state: 'done' }
        : { ...next, state: 'awaiting_quorum', gateReasons: gate.reasons };
    }
    default:
      return { ...next, state: 'escalated', escalateReason: `unknown_event:${event.type ?? 'none'}` };
  }
}

function bounded(state, kind) {
  // Same discipline as the CI repair lane: bounded attempts, then escalate
  // to the owner with evidence instead of looping forever.
  if (state.iteration >= MAX_ITERATIONS || state.failures.filter(f => f.kind === kind).length >= 3) {
    return { ...state, state: 'escalated', escalateReason: `retry_budget_exhausted:${kind}` };
  }
  return { ...state, state: 'building' };
}

// Preview deploy plan: commands are data for the existing trusted publish
// stage / GitHub Actions, never executed here. Dry-run is the default.
export function previewDeployPlan(spec, { dryRun = true } = {}) {
  return {
    project: spec.slug,
    mode: dryRun ? 'dry-run' : 'execute-in-actions',
    requiresSecrets: ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID'],
    steps: [
      'npm test',
      dryRun ? 'npx wrangler@4 deploy --env preview --dry-run' : 'npx wrangler@4 deploy --env preview',
      'GET <preview-url>/health must return { ok: true, slug }',
      'Run acceptance harness against the preview URL',
    ],
    note: 'Skips cleanly until the owner provisions Cloudflare secrets; never bills.',
  };
}
