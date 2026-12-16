// Governance gates for the project factory. These mirror BADP guardrails and
// are intentionally stricter than convenience: every externally-visible or
// irreversible step is dry-run by default and needs explicit owner approval
// plus the exact app permission, checked by name (never by secret value).

export const QUORUM = 2;

// Paths a factory-generated change may never touch without owner escalation.
// Same classes as BADP itself: auth, Worker entry governance, workflows,
// governing docs, and the factory's own gates.
export const PROTECTED_PATTERNS = [
  /^\.github\/workflows\//,
  /(^|\/)auth[^/]*\.mjs$/,
  /^docs\/(STATE|MASTER_BLUEPRINT|operating-charter)\.md$/,
  /^src\/project-factory\/governance\.mjs$/,
  /^\.env($|\.)/,
  /(^|\/)(id_rsa|.*\.pem|.*\.key)$/,
];

export function protectedPaths(paths) {
  return (paths ?? []).filter(p => PROTECTED_PATTERNS.some(rx => rx.test(p)));
}

// Digest-lock for acceptance tests (SHA-256, WebCrypto: Node 22 + Workers).
export async function lockedTestDigest(content) {
  const bytes = new TextEncoder().encode(String(content));
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function verifyLockedTest({ content, expectedDigest }) {
  if (!expectedDigest) return { ok: false, reason: 'missing_digest' };
  const actual = await lockedTestDigest(content);
  return actual === expectedDigest ? { ok: true, digest: actual } : { ok: false, reason: 'digest_mismatch', digest: actual };
}

// Quorum: >=2 distinct approvers; implementer and verifier never count
// toward their own approval (independence, as in the BADP roster rules).
export function evaluateQuorum({ approvers = [], implementer, verifier } = {}) {
  const eligible = [...new Set(approvers)].filter(a => a && a !== implementer && a !== verifier);
  return { ok: eligible.length >= QUORUM, eligible, required: QUORUM, reason: eligible.length >= QUORUM ? 'quorum_met' : 'quorum_not_met' };
}

// Never-paid: only allowlisted free routes may be named in a factory plan.
export const FREE_ROUTES = Object.freeze([
  'cerebras', 'groq', 'workers-ai', 'sambanova', 'zai', 'gemini-flash-public',
  'nvidia-nim', 'deepinfra-trial', 'cohere-trial', 'openrouter-free',
  'ovh-keyless', 'llm7-keyless', 'pollinations-keyless', 'local-qwen',
]);

export function evaluateRoutes(routes = []) {
  const denied = routes.filter(r => !FREE_ROUTES.includes(r));
  return { ok: denied.length === 0, denied, reason: denied.length ? 'paid_or_unknown_route_denied' : 'free_routes_only' };
}

// The one gate that matters most: creating a repository (and, later,
// provisioning Cloudflare resources) is NOT something the factory may do on
// its own. Default is a dry-run plan. Real creation requires ALL of:
//   1. dryRun explicitly false,
//   2. ownerApproval true (recorded owner decision, not a model claim),
//   3. the BADP GitHub App granted Administration:write (repo creation) on the
//      owner account AND the new repo added to the app installation,
//   4. emergency pause off,
//   5. target owner on the allowlist, repo private by default.
// This function only *decides*; it performs no network call. The caller that
// eventually executes must re-check immediately before acting.
export function evaluateRepoCreation({
  dryRun = true, ownerApproval = false, appPermissions = [], paused = false,
  targetOwner = 'bmkamel', allowedOwners = ['bmkamel'], visibility = 'private',
} = {}) {
  const missing = [];
  if (paused) missing.push('emergency_pause_active');
  if (!allowedOwners.includes(targetOwner)) missing.push('target_owner_not_allowlisted');
  if (visibility !== 'private') missing.push('visibility_must_default_private');
  if (dryRun) return { ok: true, mode: 'dry-run', missing, reason: 'dry_run_plan_only_no_repo_created' };
  if (!ownerApproval) missing.push('owner_approval_required');
  if (!appPermissions.includes('administration:write')) missing.push('github_app_administration_write_not_granted');
  if (!appPermissions.includes('contents:write')) missing.push('github_app_contents_write_not_granted');
  return missing.length
    ? { ok: false, mode: 'blocked', missing, reason: 'repo_creation_gate_not_satisfied' }
    : { ok: true, mode: 'create', missing, reason: 'all_gates_satisfied' };
}

// Combined pre-publish gate for one factory iteration.
export function evaluatePublishGate({ paused = false, changedPaths = [], approvers, implementer, verifier, routes = [], ciGreen = false, lockedTestsOk = false } = {}) {
  const reasons = [];
  if (paused) reasons.push('emergency_pause_active');
  const prot = protectedPaths(changedPaths);
  if (prot.length) reasons.push(`protected_paths_escalate:${prot.join(',')}`);
  const quorum = evaluateQuorum({ approvers, implementer, verifier });
  if (!quorum.ok) reasons.push(quorum.reason);
  const routeCheck = evaluateRoutes(routes);
  if (!routeCheck.ok) reasons.push(routeCheck.reason);
  if (!ciGreen) reasons.push('ci_not_green_on_exact_head');
  if (!lockedTestsOk) reasons.push('locked_tests_not_verified');
  return { ok: reasons.length === 0, reasons, quorum };
}
