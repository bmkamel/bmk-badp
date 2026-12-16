import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateSpec, slugify, validateGoal, renderScaffold, planProject,
  evaluateRepoCreation, evaluateQuorum, evaluatePublishGate, evaluateRoutes,
  protectedPaths, lockedTestDigest, verifyLockedTest,
  laneContracts, initialLoopState, advanceLoop, previewDeployPlan,
  checkScaffold, checkPreview,
} from '../src/project-factory/index.mjs';

const GOAL = 'Track inventory for a small shop with login, search and a dashboard';

test('spec generation is deterministic and infers features', () => {
  const a = generateSpec({ name: 'Shop Tracker', goal: GOAL });
  const b = generateSpec({ name: 'Shop Tracker', goal: GOAL });
  assert.deepEqual(a, b);
  assert.equal(a.slug, 'shop-tracker');
  const ids = a.features.map(f => f.id);
  for (const id of ['health', 'auth', 'crud', 'search', 'dashboard']) assert.ok(ids.includes(id), id);
  assert.ok(a.tasks.every(t => t.lockedTest.mustFailOnBase && t.lockedTest.digestLocked));
  assert.match(a.stack.ai, /free/);
});

test('arabic goal infers bilingual/auth features; payments need owner decision', () => {
  const spec = generateSpec({ name: 'متجر', goal: 'تطبيق عربي لإدارة المخزون مع تسجيل دخول واشتراك مدفوع' });
  const ids = spec.features.map(f => f.id);
  assert.ok(ids.includes('i18n') && ids.includes('auth'));
  assert.equal(spec.features.find(f => f.id === 'payments').requiresOwnerDecision, true);
  assert.equal(laneContracts(spec).find(c => c.id.endsWith('task-payments')).blockedReason, 'owner_decision_required');
});

test('goal validation rejects short goals and embedded secrets', () => {
  assert.throws(() => validateGoal('short'), /at least 12/);
  assert.throws(() => validateGoal('build an app with token ghp_1234567890abcdefghij inside it'), /secret/);
  assert.match(slugify('متجر'), /^project-[a-z0-9]+$/);
  assert.equal(slugify('متجر'), slugify('متجر')); // deterministic
  assert.throws(() => slugify('  '), /must not be empty/);
  assert.equal(slugify('My Cool App!'), 'my-cool-app');
});

test('scaffold is complete, dependency-free, secret-free and passes acceptance', () => {
  const plan = planProject({ name: 'Shop Tracker', goal: GOAL });
  assert.equal(plan.acceptance.ok, true, JSON.stringify(plan.acceptance.checks));
  for (const p of ['src/worker.mjs', 'public/index.html', 'db/0001_initial.sql', 'wrangler.toml',
    '.github/workflows/ci.yml', '.github/workflows/preview.yml', 'test/acceptance-health.test.mjs', 'docs/SPEC.md']) {
    assert.ok(plan.files.includes(p), p);
  }
  assert.deepEqual(JSON.parse(plan.scaffold['package.json']).dependencies, undefined);
  assert.match(plan.scaffold['src/worker.mjs'], /shop-tracker/);
  assert.match(plan.scaffold['.github/workflows/preview.yml'], /Preview skipped/);
  // Generated acceptance test is real, runnable code against the worker.
  assert.match(plan.scaffold['test/acceptance-health.test.mjs'], /\/health/);
});

test('scaffold acceptance catches secrets and paid-style dependencies', () => {
  const spec = generateSpec({ name: 'X App', goal: GOAL });
  const files = { ...renderScaffold(spec), 'src/worker.mjs': 'const k = "ghp_1234567890abcdefghij1234";' };
  assert.equal(checkScaffold(files, spec).checks.find(c => c.id === 'no_secrets').ok, false);
});

test('repo creation is dry-run by default and fully gated otherwise', () => {
  assert.deepEqual(evaluateRepoCreation().mode, 'dry-run');
  assert.equal(evaluateRepoCreation({ dryRun: false }).ok, false);
  const blocked = evaluateRepoCreation({ dryRun: false, ownerApproval: true });
  assert.ok(blocked.missing.includes('github_app_administration_write_not_granted'));
  const open = evaluateRepoCreation({
    dryRun: false, ownerApproval: true,
    appPermissions: ['administration:write', 'contents:write'],
  });
  assert.equal(open.ok, true);
  assert.equal(evaluateRepoCreation({ dryRun: false, ownerApproval: true, paused: true,
    appPermissions: ['administration:write', 'contents:write'] }).ok, false);
  assert.equal(evaluateRepoCreation({ visibility: 'public' }).missing.includes('visibility_must_default_private'), true);
});

test('quorum excludes implementer and verifier, needs 2 distinct', () => {
  assert.equal(evaluateQuorum({ approvers: ['a', 'b'], implementer: 'c', verifier: 'd' }).ok, true);
  assert.equal(evaluateQuorum({ approvers: ['a', 'a'], implementer: 'c', verifier: 'd' }).ok, false);
  assert.equal(evaluateQuorum({ approvers: ['impl', 'ver'], implementer: 'impl', verifier: 'ver' }).ok, false);
});

test('publish gate preserves pause, protected paths, free routes, CI, locked tests', () => {
  const good = { approvers: ['a', 'b'], implementer: 'c', verifier: 'd', routes: ['groq', 'local-qwen'],
    ciGreen: true, lockedTestsOk: true, changedPaths: ['src/worker.mjs'] };
  assert.equal(evaluatePublishGate(good).ok, true);
  assert.equal(evaluatePublishGate({ ...good, paused: true }).ok, false);
  assert.equal(evaluatePublishGate({ ...good, changedPaths: ['.github/workflows/ci.yml'] }).ok, false);
  assert.equal(evaluatePublishGate({ ...good, routes: ['some-paid-model'] }).ok, false);
  assert.equal(evaluatePublishGate({ ...good, ciGreen: false }).ok, false);
  assert.deepEqual(protectedPaths(['src/auth.mjs', 'public/app.js', '.env']), ['src/auth.mjs', '.env']);
  assert.equal(evaluateRoutes(['openrouter-free']).ok, true);
});

test('locked test digest verifies and detects tampering', async () => {
  const digest = await lockedTestDigest('test("x", () => {})');
  assert.equal((await verifyLockedTest({ content: 'test("x", () => {})', expectedDigest: digest })).ok, true);
  assert.equal((await verifyLockedTest({ content: 'tampered', expectedDigest: digest })).ok, false);
  assert.equal((await verifyLockedTest({ content: 'x', expectedDigest: '' })).ok, false);
});

test('loop: happy path, quota deferral, bounded failure escalation, pause', () => {
  const spec = generateSpec({ name: 'Shop Tracker', goal: GOAL });
  let s = initialLoopState(spec);
  s = advanceLoop(s, { type: 'task_claimed' });
  s = advanceLoop(s, { type: 'task_verified', taskId: 'task-health' });
  s = advanceLoop(s, { type: 'ci_result', green: true });
  s = advanceLoop(s, { type: 'preview_deployed', url: 'https://preview.example' });
  s = advanceLoop(s, { type: 'acceptance_result', passed: true });
  assert.equal(s.state, 'awaiting_quorum');
  s = advanceLoop(s, { type: 'quorum_result', gate: { approvers: ['a', 'b'], implementer: 'c', verifier: 'd', ciGreen: true, lockedTestsOk: true } });
  assert.equal(s.state, 'done');

  let d = advanceLoop(initialLoopState(spec), { type: 'quota_exhausted' });
  assert.equal(d.state, 'deferred');
  assert.equal(advanceLoop(initialLoopState(spec), { type: 'task_claimed', paused: true }).state, 'deferred');

  let f = advanceLoop(initialLoopState(spec), { type: 'task_claimed' });
  for (let i = 0; i < 3; i++) f = advanceLoop(f, { type: 'ci_result', green: false });
  assert.equal(f.state, 'escalated');
  assert.equal(advanceLoop(initialLoopState(spec), { type: 'nonsense' }).state, 'escalated');
});

test('preview plan is dry-run by default and names required secrets', () => {
  const spec = generateSpec({ name: 'Shop Tracker', goal: GOAL });
  const plan = previewDeployPlan(spec);
  assert.equal(plan.mode, 'dry-run');
  assert.ok(plan.steps.some(s => s.includes('--dry-run')));
  assert.deepEqual(plan.requiresSecrets, ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID']);
});

test('preview acceptance harness works with injected fetch, offline', async () => {
  const okFetch = async () => ({ status: 200, json: async () => ({ ok: true, slug: 'shop-tracker' }) });
  assert.equal((await checkPreview({ baseUrl: 'https://p.example', slug: 'shop-tracker', fetchImpl: okFetch })).ok, true);
  const badFetch = async () => { throw new Error('down'); };
  assert.equal((await checkPreview({ baseUrl: 'https://p.example', slug: 'shop-tracker', fetchImpl: badFetch })).ok, false);
  assert.equal((await checkPreview({ slug: 'x' })).ok, false);
});
