// Autonomous free-OSS tool discovery/evaluation/install pipeline.
// Owner ruling: the team itself researches free open-source tools that
// enable its work/growth and installs them automatically. Safety is
// structural, not discretionary: only permissive licences may be embedded,
// versions are pinned (never latest), installs run sandboxed with no
// network/credentials, evaluation must beat the incumbent on held-out
// tasks, every install lands as a bot PR through verify/review/publish,
// and rollback is a revert. Paid, AGPL/SSPL/Elastic embedding, unpinned,
// or credential-hungry tools are rejected by code, not by judgement.
export const ALLOWED_LICENCES = Object.freeze(['MIT', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', 'ISC']);
export const DISCOVERY_SOURCES = Object.freeze([
  Object.freeze({ id: 'github-search', kind: 'search', trust: 'untrusted-metadata-only',
    queries: Object.freeze(['topic:ai-agents language:TypeScript stars:>1000', 'topic:llm-evaluation stars:>500', 'topic:agent-memory stars:>500', 'topic:mcp-server stars:>500']) }),
  Object.freeze({ id: 'oss-registry', kind: 'internal', trust: 'curated', queries: Object.freeze([]) }),
  Object.freeze({ id: 'research-lanes', kind: 'internal', trust: 'evidence-only', queries: Object.freeze([]) }),
]);
const PINNED = /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/u;
export function evaluateToolCandidate(c = {}) {
  const reasons = [];
  if (!ALLOWED_LICENCES.includes(c.licence)) reasons.push('licence_not_permissive');
  if (c.cost !== 'free' && c.cost !== 'self-host-free') reasons.push('not_free');
  if (typeof c.version !== 'string' || !PINNED.test(c.version)) reasons.push('version_not_pinned');
  if (c.requiresCredentials === true) reasons.push('requires_credentials');
  if (c.networkEgress === true && c.sandboxed !== true) reasons.push('unsandboxed_network');
  if (c.embed === true && c.licence !== 'MIT' && c.licence !== 'Apache-2.0' && !String(c.licence).startsWith('BSD')) reasons.push('embed_licence_gate');
  const score = reasons.length ? 0 : Math.min(100,
    40 + (c.stars >= 10000 ? 20 : c.stars >= 1000 ? 10 : 0)
    + (c.activeMaintenance === true ? 20 : 0)
    + (c.headless === true ? 10 : 0) + (c.sandboxed === true ? 10 : 0));
  return Object.freeze({ name: c.name ?? null, layer: c.layer ?? null,
    verdict: reasons.length ? 'reject' : score >= 70 ? 'trial' : 'watch',
    score, reasons: Object.freeze(reasons) });
}
// Install plan: deterministic steps, each gated; failure at any step
// aborts to rollback. The plan is data the pipeline executes; a tool
// never installs itself and never bypasses verify/review/publish.
export function installPlan(c = {}) {
  const ev = evaluateToolCandidate(c);
  if (ev.verdict !== 'trial') return Object.freeze({ name: c.name ?? null, verdict: ev.verdict, steps: Object.freeze([]), rollback: 'none_needed' });
  return Object.freeze({ name: c.name, verdict: 'trial', version: c.version,
    steps: Object.freeze([
      'branch:codex/tool-' + String(c.name).toLowerCase().replace(/[^a-z0-9]+/gu, '-'),
      'pin:' + c.name + '@' + c.version,
      'sandbox:network-none,rootless,no-credentials,read-only-repo',
      'held-out-eval:must-beat-incumbent-or-reject',
      'locked-tests:adapter-gates-in-ci',
      'bot-pr:verify+independent-review+quorum',
      'merge:green-exact-head-only',
      'monitor:publish-rate-and-reject-rate-7d',
    ]),
    rollback: 'revert-merge-commit;adapter-is-isolated-no-data-migration' });
}
export function discoveryQueue(candidates = []) {
  return Object.freeze((Array.isArray(candidates) ? candidates : [])
    .map((c) => Object.freeze({ candidate: c, evaluation: evaluateToolCandidate(c), plan: installPlan(c) }))
    .sort((a, b) => b.evaluation.score - a.evaluation.score));
}
export const toolDiscoveryLabel = (lang) => lang === 'ar'
  ? 'اكتشاف الأدوات مفتوحة المصدر ذاتياً ببوابات أمان'
  : 'Autonomous open-source tool discovery with safety gates';
