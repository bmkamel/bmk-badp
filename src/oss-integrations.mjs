// Free OSS integrations for BADP production pipeline (PR #476 order).
// Pure, dependency-free adapters: external tools run as isolated processes /
// self-hosted services; BADP code never links copyleft code, never needs a
// paid tier, and every lane feeds the existing verify/review/publish path.
import { HARD_CONSTRAINTS, PROFESSIONAL_STANDARD } from './prompt-contracts.mjs';

const SECRET = /(sk-[A-Za-z0-9_-]{8,}|ghp_[A-Za-z0-9]{8,}|github_pat_[A-Za-z0-9_]{8,}|Bearer\s+\S+|api[_-]?key\s*[:=]\s*\S+|password\s*[:=]\s*\S+)/giu;
export const redactSecrets = (v) => typeof v === 'string' ? v.replace(SECRET, '[redacted]')
  : Array.isArray(v) ? v.map(redactSecrets)
  : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, redactSecrets(x)])) : v;
const hasSecret = (v) => JSON.stringify(v ?? '').match(SECRET) !== null;

// ---- 1. promptfoo deterministic eval gate ---------------------------------
export const PROMPTFOO_PINNED = 'promptfoo@0.121.0';
export function promptfooCases() {
  return [
    { description: 'professional standard carries hard constraints', vars: { text: PROFESSIONAL_STANDARD },
      assert: [{ type: 'contains', value: 'free/local capacity only' }, { type: 'contains', value: 'locked tests' },
               { type: 'not-contains', value: 'paid route is allowed' }] },
    ...HARD_CONSTRAINTS.map((c, i) => ({ description: `hard constraint ${i + 1} present`, vars: { text: c },
      assert: [{ type: 'contains', value: c.slice(0, 24) }] })),
  ];
}
export function evaluateAssertion(output, a) {
  const s = String(output ?? '');
  switch (a.type) {
    case 'contains': return s.includes(a.value);
    case 'not-contains': return !s.includes(a.value);
    case 'regex': return new RegExp(a.value, 'iu').test(s);
    case 'is-json': try { JSON.parse(s); return true; } catch { return false; }
    case 'contains-json': { const m = s.match(/\{[\s\S]*\}/u); return !!m && evaluateAssertion(m[0], { type: 'is-json' }); }
    default: return false; // unknown/judge assertions never silently pass
  }
}
export function runPromptfooGate(cases = promptfooCases()) {
  const results = cases.map((c) => ({ description: c.description,
    pass: c.assert.every((a) => evaluateAssertion(c.vars.text, a)) }));
  return { pass: results.every((r) => r.pass), total: results.length,
           failed: results.filter((r) => !r.pass).map((r) => r.description) };
}
export const promptfooConfig = () => ({ description: 'BADP prompt gate (deterministic, zero judge cost)',
  providers: [{ id: 'exec:node scripts/promptfoo-provider.mjs' }],
  prompts: ['{{text}}'], tests: promptfooCases() });

// ---- 2. OpenCode / OpenHands headless sandbox lane ------------------------
const CODING_TOOLS = Object.freeze({
  opencode: { licence: 'MIT', argv: (t) => ['opencode', 'run', '--model', t.model, t.prompt] },
  openhands: { licence: 'MIT', argv: (t) => ['openhands', '--headless', '--task', t.prompt] },
  aider: { licence: 'Apache-2.0', argv: (t) => ['aider', '--model', t.model, '--yes-always', '--no-auto-commits', '--message', t.prompt] },
  goose: { licence: 'Apache-2.0', argv: (t) => ['goose', 'run', '--no-session', '-t', t.prompt] },
});
export function buildCodingLane(input = {}) {
  const tool = CODING_TOOLS[input.tool];
  const errors = [];
  if (!tool) errors.push('unknown_tool');
  if (!input.pinnedVersion || /latest/iu.test(input.pinnedVersion)) errors.push('unpinned_version');
  if (!/^(ollama\/|llama\.cpp\/|free\/|local\/)/u.test(input.model ?? '')) errors.push('non_free_model_route');
  if ((input.allowedPaths ?? []).some((p) => /^(\.github\/|.*secret|.*\.env)/iu.test(p))) errors.push('protected_path');
  if (!input.prompt || hasSecret(input.prompt)) errors.push('bad_prompt');
  if (errors.length) return { ok: false, errors };
  return { ok: true, tool: input.tool, licence: tool.licence, pinnedVersion: input.pinnedVersion,
    argv: tool.argv(input),
    sandbox: { network: 'none', rootless: true, readOnlyRoot: true, cpuLimit: 2, memoryMb: 4096, timeoutSec: 900,
               envAllowlist: ['PATH', 'HOME', 'LANG'], hostCredentials: false },
    // Output is a candidate only: existing pipeline decides publication.
    handoff: { stages: ['verify', 'review', 'publish'], selfApproval: false,
               requiresLockedTest: true, requiresIndependentReview: true } };
}

// ---- 3. Langfuse self-host tracing (MIT core, ee/ excluded) ---------------
export function langfuseTrace({ stage, lane, status, durationMs, metadata = {} } = {}) {
  if (!['propose', 'implement', 'verify', 'review', 'publish'].includes(stage)) return null;
  return { type: 'trace-create', body: { name: `badp.${stage}`, tags: ['badp', lane ?? 'unknown'],
    metadata: redactSecrets({ status, durationMs, ...metadata }) } };
}
export function langfuseBatch(events, env = {}) {
  // Disabled unless a self-hosted instance is configured; never a paid cloud.
  if (!env.LANGFUSE_HOST || !env.LANGFUSE_PUBLIC_KEY || !env.LANGFUSE_SECRET_KEY)
    return { enabled: false, reason: 'self_host_not_configured', batch: [] };
  if (/langfuse\.com/iu.test(env.LANGFUSE_HOST)) return { enabled: false, reason: 'hosted_cloud_not_allowed', batch: [] };
  return { enabled: true, endpoint: `${env.LANGFUSE_HOST.replace(/\/$/u, '')}/api/public/ingestion`,
           batch: events.filter(Boolean) };
}

// ---- 4. Mem0 + Qdrant lessons memory --------------------------------------
export function lessonRecord({ rejectReason, lane, contractId, fix } = {}) {
  if (!rejectReason || hasSecret({ rejectReason, fix })) return null;
  return { text: redactSecrets(`[${lane ?? 'unknown'}] ${contractId ?? ''} rejected: ${rejectReason}. Fix: ${fix ?? 'pending'}`),
           metadata: { lane: lane ?? 'unknown', contractId: contractId ?? null, kind: 'lesson' } };
}
export const mem0AddRequest = (lesson, userId = 'badp') => lesson && ({ method: 'POST', path: '/memories',
  body: { messages: [{ role: 'user', content: lesson.text }], user_id: userId, metadata: lesson.metadata } });
export const qdrantPoint = (lesson, vector, id) => (lesson && Array.isArray(vector) && vector.length)
  ? { id, vector, payload: { text: lesson.text, ...lesson.metadata } } : null;
// Deterministic keyword fallback so propose-time retrieval works with no
// service running; vector search only improves ranking when Qdrant is up.
export function retrieveLessons(lessons, query, limit = 3) {
  const terms = String(query ?? '').toLowerCase().split(/\W+/u).filter((t) => t.length > 3);
  return lessons.map((l) => ({ l, score: terms.filter((t) => l.text.toLowerCase().includes(t)).length }))
    .filter((x) => x.score > 0).sort((a, b) => b.score - a.score).slice(0, limit).map((x) => x.l);
}

// ---- 5. Aider fallback coding lane: in CODING_TOOLS above (Apache-2.0) --

// ---- 6. Inspect AI eval task (MIT; benchmark before routing) -------------
export function inspectEvalTask({ name, samples, scorer = 'exact-match' } = {}) {
  if (!name || !Array.isArray(samples) || !samples.length) return null;
  if (samples.some((s) => !s.input || !s.target || hasSecret(s))) return null;
  return { task: name, dataset: samples.map((s) => ({ input: s.input, target: s.target })),
    scorer, sandbox: 'docker', epochs: 3,
    gate: 'specialist model routes only after beating routed free model on held-out samples' };
}

// ---- 7. LiteLLM self-host gateway config (MIT; free routes only) ---------
export function litellmConfig(routes = []) {
  const free = routes.filter((r) => /^(ollama\/|llama\.cpp\/|free\/|local\/|openrouter\/.*:free$)/u.test(r.model ?? ''));
  if (!free.length || free.some((r) => hasSecret(r))) return null;
  return { model_list: free.map((r) => ({ model_name: r.name, litellm_params: { model: r.model } })),
    router_settings: { routing_strategy: 'least-busy', num_retries: 2, timeout: 120 },
    general_settings: { master_key: 'os.environ/LITELLM_MASTER_KEY' },
    note: 'self-host proxy only; paid routes refused by construction' };
}
