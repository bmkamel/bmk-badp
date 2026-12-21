// Self-healing CI repair decision logic. Pure; the repair lane executes it.
// Invariants: never merge red, protected paths/pause/quorum always respected,
// workflow-file fixes need a token with Workflows permission (BADP App),
// otherwise the exact patch is recorded for the owner instead of failing silently.
export const REPAIR_ROLE = 'maintenance-engineer';
export const MAX_REPAIR_ATTEMPTS = 3;
export const PROTECTED_PREFIXES = ['src/auth', 'preview/worker.mjs', 'docs/company-operating-model.md'];

export function planCiRepair(input = {}) {
  const {
    conclusion, isTeamPr = false, paused = false, attempts = 0,
    touchedPaths = [], fixTouchesWorkflow = false, badpAppHasWorkflows = false,
    failureKind = 'unknown',
  } = input;
  const base = {role: REPAIR_ROLE, mergeRed: false, requiresQuorum: true, failureKind};
  if (conclusion !== 'failure') return {...base, action: 'ignore', reason: 'ci_not_failed'};
  if (paused) return {...base, action: 'hold', reason: 'engineering_paused'};
  if (!isTeamPr) return {...base, action: 'ignore', reason: 'not_team_pr'};
  if (attempts >= MAX_REPAIR_ATTEMPTS) return {...base, action: 'escalate_owner', reason: 'repair_attempts_exhausted'};
  const protectedHit = touchedPaths.filter(p => PROTECTED_PREFIXES.some(x => p.startsWith(x)));
  if (protectedHit.length) return {...base, action: 'escalate_owner', reason: 'protected_path', protectedHit};
  if (fixTouchesWorkflow && !badpAppHasWorkflows) {
    return {...base, action: 'record_patch', reason: 'badp_app_missing_workflows_permission',
      ownerAction: 'Grant Workflows (read/write) to the BADP GitHub App and accept the permission update on its installation; until then apply the recorded patch manually.'};
  }
  return {...base, action: 'repair_pr', reason: 'smallest_fix_proposed',
    branch: 'codex/ci-repair', attempt: attempts + 1};
}

// One canonical tracker issue for every CI failure. The previous title
// embedded the workflow run id, so the open-issue search could never match
// a prior failure and each failed run opened a fresh duplicate (87 open
// duplicates accumulated). Run identity belongs in the comment body.
export const CI_REPAIR_ISSUE_TITLE = 'BADP CI repair';
const LEGACY_CI_REPAIR_TITLE = /^BADP CI repair: run \d+$/;

export function ciRepairIssueDecision(plan = {}, openIssues = []) {
  // ignore = not a team PR / CI did not fail: no tracker noise at all.
  if (!plan || plan.action === 'ignore' || !plan.action) {
    return {action: 'skip', title: CI_REPAIR_ISSUE_TITLE, reason: plan?.reason ?? 'no_plan'};
  }
  const issues = Array.isArray(openIssues) ? openIssues : [];
  const canonical = issues.filter(i => i && i.title === CI_REPAIR_ISSUE_TITLE);
  // Transition: reuse a still-open legacy per-run issue instead of creating
  // yet another one; it becomes the tracker until closed.
  const legacy = issues.filter(i => i && LEGACY_CI_REPAIR_TITLE.test(String(i.title ?? '')));
  const existing = [...canonical, ...legacy]
    .filter(i => Number.isSafeInteger(i.number))
    .sort((a, b) => b.number - a.number)[0];
  if (existing) return {action: 'comment', title: CI_REPAIR_ISSUE_TITLE, issueNumber: existing.number};
  return {action: 'create', title: CI_REPAIR_ISSUE_TITLE};
}
