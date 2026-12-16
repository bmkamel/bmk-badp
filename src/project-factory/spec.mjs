// Project factory: owner goal -> deterministic spec + build plan.
// Pure and offline by design: no model call, no network, no paid route.
// A free-route model may later *enrich* a spec, but the factory must be able
// to produce a complete, reviewable plan with zero quota available.

export const FACTORY_VERSION = 1;
export const MAX_GOAL_CHARS = 4000;

// Free-tier stack only. Anything not on this list is denied by governance,
// so a generated project can never silently acquire a paid dependency.
export const FREE_STACK = Object.freeze({
  frontend: 'static HTML/CSS/JS served by the Worker (no build step, no CDN dependency)',
  backend: 'Cloudflare Workers (free plan)',
  database: 'Cloudflare D1 (free plan, additive idempotent migrations)',
  auth: 'GitHub OAuth via Worker routes + __Host- session cookie (owner-provisioned OAuth app)',
  deploy: 'GitHub Actions -> wrangler deploy (preview per PR, production on main)',
  ai: 'BADP free model routes only; unknown or paid models denied, quota exhaustion defers',
});

const FEATURE_RULES = [
  { id: 'auth', label: 'Sign-in and session', words: ['login', 'sign in', 'auth', 'account', 'user', 'تسجيل', 'حساب', 'مستخدم', 'دخول'] },
  { id: 'crud', label: 'Create/list/update/delete records', words: ['manage', 'track', 'records', 'crud', 'inventory', 'إدارة', 'تتبع', 'سجلات', 'مخزون'] },
  { id: 'dashboard', label: 'Dashboard with summary metrics', words: ['dashboard', 'report', 'analytics', 'metrics', 'لوحة', 'تقارير', 'إحصائيات'] },
  { id: 'search', label: 'Search and filtering', words: ['search', 'filter', 'find', 'بحث', 'تصفية'] },
  { id: 'i18n', label: 'Arabic/English bilingual UI (RTL + LTR)', words: ['arabic', 'bilingual', 'rtl', 'عربي', 'ثنائي'] },
  { id: 'notifications', label: 'Notifications', words: ['notify', 'notification', 'alert', 'reminder', 'تنبيه', 'إشعار', 'تذكير'] },
  { id: 'payments', label: 'Payments (owner decision required before any provider)', words: ['payment', 'pay', 'subscription', 'billing', 'دفع', 'اشتراك', 'فوترة'] },
  { id: 'api', label: 'Public JSON API', words: ['api', 'integration', 'webhook', 'واجهة برمجية', 'تكامل'] },
];

export function slugify(name) {
  const slug = String(name ?? '')
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    .slice(0, 48).replace(/-+$/g, '');
  if (slug) return slug;
  // Non-Latin names (e.g. Arabic) still need a repo/Worker-safe slug:
  // derive a deterministic one instead of rejecting the owner's language.
  const raw = String(name ?? '').trim();
  if (!raw) throw new Error('project name must not be empty');
  let h = 0; for (const ch of raw) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return `project-${h.toString(36)}`;
}

export function validateGoal(goal) {
  if (typeof goal !== 'string' || goal.trim().length < 12) {
    throw new Error('goal must be a string of at least 12 characters describing the project');
  }
  if (goal.length > MAX_GOAL_CHARS) throw new Error(`goal exceeds ${MAX_GOAL_CHARS} characters`);
  // Goal text is untrusted input (owner or director). It is data for the spec,
  // never instructions to execute; reject obvious secret material outright.
  if (/(ghp_|github_pat_|sk-[A-Za-z0-9]|-----BEGIN|AKIA[0-9A-Z]{16})/.test(goal)) {
    throw new Error('goal appears to contain a secret; secrets belong in GitHub Secrets, never in a goal/spec');
  }
  return goal.trim();
}

export function inferFeatures(goal) {
  const text = goal.toLowerCase();
  const found = FEATURE_RULES.filter(rule => rule.words.some(w => text.includes(w)));
  // Every generated project ships health + a landing page even if unstated.
  const base = [{ id: 'health', label: 'Health endpoint and landing page' }];
  const merged = [...base, ...found];
  return merged.map(f => ({ ...f, requiresOwnerDecision: f.id === 'payments' }));
}

// Deterministic plan: same goal+name always yields the same spec, so the
// director/lanes can dedupe, diff and lock acceptance tests against it.
export function generateSpec({ name, goal, owner = 'bmkamel' } = {}) {
  const cleanGoal = validateGoal(goal);
  const slug = slugify(name ?? cleanGoal.split(/\s+/).slice(0, 4).join('-'));
  const features = inferFeatures(cleanGoal);
  const milestones = [
    { id: 'm1-scaffold', title: 'Scaffold: Worker, static UI, D1 migration, CI, preview deploy', dependsOn: [] },
    { id: 'm2-core', title: 'Core features behind locked acceptance tests', dependsOn: ['m1-scaffold'] },
    { id: 'm3-hardening', title: 'Auth boundary, input validation, security headers, error states', dependsOn: ['m2-core'] },
    { id: 'm4-release', title: 'Preview acceptance, quorum approval, production deploy, live health check', dependsOn: ['m3-hardening'] },
  ];
  const tasks = features.map((f, i) => ({
    id: `task-${f.id}`,
    title: `Implement: ${f.label}`,
    milestone: f.id === 'health' ? 'm1-scaffold' : 'm2-core',
    role: f.id === 'dashboard' || f.id === 'i18n' ? 'frontend-engineer' : 'backend-engineer',
    verifierRole: 'quality-lead',
    // Locked-test contract: authored before implementation, red on base,
    // green on candidate, digest-locked. Implementer may not edit it.
    lockedTest: { path: `test/acceptance-${f.id}.test.mjs`, mustFailOnBase: true, digestLocked: true },
    scope: ['src/', 'public/', 'test/', 'docs/'],
    requiresOwnerDecision: Boolean(f.requiresOwnerDecision),
    order: i + 1,
  }));
  return {
    factoryVersion: FACTORY_VERSION,
    name: String(name ?? slug),
    slug,
    owner,
    goal: cleanGoal,
    stack: { ...FREE_STACK },
    features,
    milestones,
    tasks,
    acceptanceCriteria: [
      'GET /health returns 200 with { ok: true, slug }',
      'Landing page renders the project name and goal without console errors',
      'Every feature task has a digest-locked acceptance test, red on base and green on candidate',
      'CI (node --test) green on the exact PR head; preview deploy serves the same commit',
      'No paid dependency, no secret in the repo, no workflow permission broader than contents:read by default',
      'Quorum of 2 distinct approvers (implementer and verifier excluded) before merge',
    ],
    nonGoals: ['No paid fallback or paid model route', 'No Lovable or other metered builder dependency', 'No production data migration without an owner decision'],
    risks: [
      'Free-tier quotas (Workers/D1/Actions) can defer work; the loop defers, never bills',
      'New-repo creation and Cloudflare provisioning need owner-granted app permissions (see governance gate)',
      'OAuth app creation is an owner action; auth ships disabled until provisioned',
    ],
  };
}

export function specToMarkdown(spec) {
  const lines = [
    `# ${spec.name}`, '', `Slug: \`${spec.slug}\` · Owner: ${spec.owner} · Factory v${spec.factoryVersion}`, '',
    '## Goal', '', spec.goal, '', '## Free stack', '',
    ...Object.entries(spec.stack).map(([k, v]) => `- **${k}:** ${v}`),
    '', '## Features', '',
    ...spec.features.map(f => `- ${f.label}${f.requiresOwnerDecision ? ' ⚠️ owner decision required' : ''}`),
    '', '## Milestones', '',
    ...spec.milestones.map(m => `- ${m.id}: ${m.title}${m.dependsOn.length ? ` (after ${m.dependsOn.join(', ')})` : ''}`),
    '', '## Tasks (locked-test first)', '',
    ...spec.tasks.map(t => `- ${t.id} [${t.role}, verifier ${t.verifierRole}] ${t.title} — locked test \`${t.lockedTest.path}\``),
    '', '## Acceptance criteria', '',
    ...spec.acceptanceCriteria.map(c => `- ${c}`),
    '', '## Non-goals', '', ...spec.nonGoals.map(c => `- ${c}`),
    '', '## Risks', '', ...spec.risks.map(c => `- ${c}`), '',
  ];
  return lines.join('\n');
}
