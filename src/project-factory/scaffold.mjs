// Scaffold renderer: spec -> complete file map for a new free-stack project.
// Pure function, no filesystem/network. The CLI writes files only on --write;
// repo creation is a separate governance-gated step (see governance.mjs).
import { specToMarkdown } from './spec.mjs';

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fill = (tpl, spec) => tpl
  .replaceAll('__SLUG__', spec.slug)
  .replaceAll('__NAME__', esc(spec.name))
  .replaceAll('__GOAL__', esc(spec.goal));

const WORKER = `// __NAME__ — Cloudflare Worker (free plan). No dependencies.
const SECURITY_HEADERS = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'content-security-policy': "default-src 'self'; script-src 'self'; style-src 'self'",
};
const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json', ...SECURITY_HEADERS },
});

export async function handle(request, env = {}) {
  const url = new URL(request.url);
  if (url.pathname === '/health') return json({ ok: true, slug: '__SLUG__' });
  if (url.pathname === '/auth/status') {
    // Auth ships disabled until the owner provisions a GitHub OAuth app and
    // sets GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET as Worker secrets.
    return json({ authEnabled: Boolean(env.GITHUB_CLIENT_ID) });
  }
  if (url.pathname === '/api/items' && request.method === 'GET') {
    if (!env.DB) return json({ items: [], note: 'D1 binding DB not provisioned yet' });
    const { results } = await env.DB.prepare('SELECT id, title, created_at FROM items ORDER BY id DESC LIMIT 100').all();
    return json({ items: results });
  }
  if (url.pathname === '/api/items' && request.method === 'POST') {
    if (!env.DB) return json({ error: 'database_not_provisioned' }, 503);
    let body; try { body = await request.json(); } catch { return json({ error: 'invalid_json' }, 400); }
    const title = typeof body?.title === 'string' ? body.title.trim().slice(0, 200) : '';
    if (!title) return json({ error: 'title_required' }, 400);
    const row = await env.DB.prepare('INSERT INTO items (title) VALUES (?) RETURNING id, title, created_at').bind(title).first();
    return json({ item: row }, 201);
  }
  if (url.pathname.startsWith('/api/')) return json({ error: 'not_found' }, 404);
  if (env.ASSETS) return env.ASSETS.fetch(request);
  return new Response('__NAME__', { headers: { 'content-type': 'text/html; charset=utf-8', ...SECURITY_HEADERS } });
}
export default { fetch: handle };
`;

const INDEX_HTML = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>__NAME__</title><link rel="stylesheet" href="/style.css"></head>
<body><main><h1>__NAME__</h1><p>__GOAL__</p>
<p id="health">Checking health…</p><ul id="items"></ul></main>
<script src="/app.js"></script></body></html>
`;

const APP_JS = `fetch('/health').then(r => r.json()).then(d => {
  document.getElementById('health').textContent = d.ok ? 'Healthy: ' + d.slug : 'Unhealthy';
}).catch(() => { document.getElementById('health').textContent = 'Health check failed'; });
fetch('/api/items').then(r => r.json()).then(d => {
  document.getElementById('items').innerHTML = (d.items || []).map(i => '<li></li>').join('');
  [...document.querySelectorAll('#items li')].forEach((li, i) => { li.textContent = d.items[i].title; });
}).catch(() => {});
`;

const CI_YML = `name: CI
on: [push, pull_request]
permissions:
  contents: read
jobs:
  test:
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2
        with: { persist-credentials: false }
      - uses: actions/setup-node@49933ea5288caeca8642d1e84afbd3f7d6820020 # v4.4.0
        with: { node-version: '22' }
      - run: npm test
`;

const PREVIEW_YML = `name: Preview deploy
# Preview per PR. Skips cleanly (never bills, never fails the PR) until the
# owner adds CLOUDFLARE_API_TOKEN + CLOUDFLARE_ACCOUNT_ID repo secrets.
on: pull_request
permissions:
  contents: read
jobs:
  preview:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2
        with: { persist-credentials: false }
      - uses: actions/setup-node@49933ea5288caeca8642d1e84afbd3f7d6820020 # v4.4.0
        with: { node-version: '22' }
      - name: Deploy preview (gated on owner-provisioned Cloudflare secrets)
        env:
          CLOUDFLARE_API_TOKEN: \${{ secrets.CLOUDFLARE_API_TOKEN }}
          CLOUDFLARE_ACCOUNT_ID: \${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
        run: |
          if [ -z "$CLOUDFLARE_API_TOKEN" ] || [ -z "$CLOUDFLARE_ACCOUNT_ID" ]; then
            echo "Preview skipped: Cloudflare secrets not provisioned by owner yet."
            exit 0
          fi
          npx --yes wrangler@4 deploy --env preview
`;

const ACCEPTANCE_TEST = `import test from 'node:test';
import assert from 'node:assert/strict';
import { handle } from '../src/worker.mjs';

test('health endpoint', async () => {
  const res = await handle(new Request('https://example.test/health'));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true, slug: '__SLUG__' });
});
test('auth disabled until owner provisions OAuth', async () => {
  const res = await handle(new Request('https://example.test/auth/status'), {});
  assert.deepEqual(await res.json(), { authEnabled: false });
});
test('items list degrades gracefully without D1', async () => {
  const res = await handle(new Request('https://example.test/api/items'), {});
  assert.equal(res.status, 200);
  assert.deepEqual((await res.json()).items, []);
});
`;

export function renderScaffold(spec) {
  const files = {
    'README.md': `# ${spec.name}\n\n${spec.goal}\n\nGenerated by the BADP project factory (free stack: Cloudflare Workers + D1 + GitHub Actions). Spec: [docs/SPEC.md](docs/SPEC.md).\n\n## Run tests\n\n\`\`\`sh\nnpm test\n\`\`\`\n\n## Deploy\n\nPreview deploys per PR once the owner adds \`CLOUDFLARE_API_TOKEN\` and \`CLOUDFLARE_ACCOUNT_ID\` as repository secrets. Production deploys from \`main\` after quorum approval. No paid fallback, ever.\n`,
    'package.json': JSON.stringify({ name: spec.slug, version: '0.1.0', private: true, type: 'module', scripts: { test: 'node --test' } }, null, 2) + '\n',
    'wrangler.toml': `# Free-plan Cloudflare Worker. Owner provisions the D1 database and\n# uncomments the binding; until then /api/items degrades gracefully.\nname = "${spec.slug}"\nmain = "src/worker.mjs"\ncompatibility_date = "2025-01-01"\n\n[assets]\ndirectory = "public"\nbinding = "ASSETS"\n\n# [[d1_databases]]\n# binding = "DB"\n# database_name = "${spec.slug}-db"\n# database_id = "<owner-provisioned>"\n\n[env.preview]\nname = "${spec.slug}-preview"\n`,
    'public/index.html': fill(INDEX_HTML, spec),
    'public/app.js': APP_JS,
    'public/style.css': 'body{font-family:system-ui,sans-serif;margin:2rem auto;max-width:44rem;padding:0 1rem;line-height:1.5}\n',
    'src/worker.mjs': fill(WORKER, spec),
    'db/0001_initial.sql': '-- Additive, idempotent. Apply with: wrangler d1 migrations apply <db> --remote\nCREATE TABLE IF NOT EXISTS items (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  title TEXT NOT NULL,\n  created_at TEXT NOT NULL DEFAULT (datetime(\'now\'))\n);\n',
    'test/acceptance-health.test.mjs': fill(ACCEPTANCE_TEST, spec),
    'docs/SPEC.md': specToMarkdown(spec),
    '.github/workflows/ci.yml': CI_YML,
    '.github/workflows/preview.yml': PREVIEW_YML,
    '.gitignore': 'node_modules/\n.dev.vars\n.wrangler/\n',
    '.dev.vars.example': '# Names only — real values go in .dev.vars locally / Worker secrets in production.\nGITHUB_CLIENT_ID=\nGITHUB_CLIENT_SECRET=\n',
  };
  // Path safety: renderer output must never escape the project root.
  for (const path of Object.keys(files)) {
    if (path.startsWith('/') || path.split('/').includes('..')) throw new Error(`unsafe scaffold path: ${path}`);
  }
  return files;
}
