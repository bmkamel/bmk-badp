// Acceptance harness: checks a scaffold file map and/or a live preview URL.
// Fetch is injected so tests run offline and the harness never needs secrets.
const SECRET_PATTERNS = [/ghp_[A-Za-z0-9]{20,}/, /github_pat_[A-Za-z0-9_]{20,}/, /sk-[A-Za-z0-9]{20,}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/];

export function checkScaffold(files, spec) {
  const checks = [];
  const has = p => Object.hasOwn(files, p);
  checks.push({ id: 'has_worker', ok: has('src/worker.mjs') });
  checks.push({ id: 'has_frontend', ok: has('public/index.html') && has('public/app.js') });
  checks.push({ id: 'has_migration', ok: Object.keys(files).some(p => /^db\/\d+_.*\.sql$/.test(p)) });
  checks.push({ id: 'has_ci', ok: has('.github/workflows/ci.yml') });
  checks.push({ id: 'has_preview_workflow', ok: has('.github/workflows/preview.yml') });
  checks.push({ id: 'has_acceptance_test', ok: Object.keys(files).some(p => p.startsWith('test/acceptance-')) });
  checks.push({ id: 'spec_matches_slug', ok: (files['docs/SPEC.md'] ?? '').includes(spec.slug) });
  const all = Object.values(files).join('\n');
  checks.push({ id: 'no_secrets', ok: !SECRET_PATTERNS.some(rx => rx.test(all)) });
  let deps = {};
  try { deps = JSON.parse(files['package.json'] ?? '{}').dependencies ?? {}; } catch { /* flagged below */ }
  checks.push({ id: 'zero_dependencies', ok: Object.keys(deps).length === 0 });
  checks.push({ id: 'ci_least_privilege', ok: (files['.github/workflows/ci.yml'] ?? '').includes('contents: read') });
  return { ok: checks.every(c => c.ok), checks };
}

export async function checkPreview({ baseUrl, slug, fetchImpl = fetch } = {}) {
  if (!baseUrl) return { ok: false, checks: [{ id: 'preview_url_present', ok: false }] };
  const checks = [{ id: 'preview_url_present', ok: true }];
  try {
    const res = await fetchImpl(new URL('/health', baseUrl));
    const body = await res.json().catch(() => ({}));
    checks.push({ id: 'health_200', ok: res.status === 200 });
    checks.push({ id: 'health_slug', ok: body.ok === true && body.slug === slug });
  } catch {
    checks.push({ id: 'health_200', ok: false }, { id: 'health_slug', ok: false });
  }
  return { ok: checks.every(c => c.ok), checks };
}
