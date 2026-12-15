// Post-deploy authentication-boundary verification.
//
// AUTH_ORIGIN pins sign-in to the canonical origin: the preview origin
// (workers.dev) 303-redirects /auth/github to the canonical domain, and only
// the canonical origin redirects to GitHub and sets the transaction cookie
// (a GitHub OAuth app has exactly one callback URL). Verification must assert
// that behaviour instead of expecting a GitHub redirect on every origin.
import {pathToFileURL} from 'node:url';

export const CANONICAL_ORIGIN = 'https://badp.bmknexus.com';
export const PREVIEW_ORIGIN = 'https://badp-r1-preview.bmkamel.workers.dev';

const UNAUTHENTICATED = [
  ['GET', '/dashboard'],
  ['GET', '/api/chat'],
  ['POST', '/api/chat'],
  ['GET', '/api/office'],
  ['GET', '/dashboard/office'],
  ['GET', '/api/engineering/readiness'],
  ['GET', '/api/development/validation'],
  ['POST', '/api/development/validation'],
];

export async function verifyAuthBoundary({
  fetcher = (...args) => globalThis.fetch(...args),
  sha,
  canonicalOrigin = CANONICAL_ORIGIN,
  previewOrigin = PREVIEW_ORIGIN,
  attempts = 8,
  sleep = ms => new Promise(resolve => setTimeout(resolve, ms)),
  log = console.log,
} = {}) {
  const failures = [];
  const check = (name, ok, detail) => {
    log(`${ok ? 'ok' : 'FAIL'} - ${name}${detail ? ` (${detail})` : ''}`);
    if (!ok) failures.push(`${name}${detail ? `: ${detail}` : ''}`);
    return ok;
  };
  const get = (url, init = {}) => fetcher(url, {redirect: 'manual', signal: AbortSignal.timeout(20000), ...init});

  // Readiness: the new revision must be live on both origins.
  let ready = false;
  let lastDetail = 'no attempt made';
  for (let attempt = 1; attempt <= attempts && !ready; attempt++) {
    try {
      const details = [];
      ready = true;
      for (const origin of [previewOrigin, canonicalOrigin]) {
        const health = await get(`${origin}/api/health`);
        const body = await health.json().catch(() => ({}));
        const ok = health.status === 200 && body.version === 'r1-engineering-queue-1' && (!sha || body.sourceSha === sha);
        details.push(`${origin} health=${health.status} version=${body.version ?? 'none'} sourceSha=${body.sourceSha ?? 'none'} expectedSha=${sha ?? 'any'}`);
        ready = ready && ok;
      }
      const landing = await get(`${previewOrigin}/`);
      const landingOk = landing.status === 200 && (await landing.text()).includes('href="/auth/github"');
      details.push(`preview landing=${landing.status} signInLink=${landingOk}`);
      ready = ready && landingOk;
      lastDetail = details.join('; ');
    } catch (error) {
      ready = false;
      lastDetail = `error=${error?.message ?? error}`;
    }
    if (!ready && attempt < attempts) await sleep(3000);
  }
  check('deployed revision ready on preview and canonical origins', ready, lastDetail);
  if (!ready) throw Error(`auth boundary verification failed:\n- ${failures.join('\n- ')}`);

  for (const origin of [previewOrigin, canonicalOrigin]) {
    const landing = await get(`${origin}/`);
    check(`${origin}/ landing links to sign-in`, landing.status === 200 && (await landing.text()).includes('href="/auth/github"'), `status=${landing.status}`);
    for (const [method, path] of UNAUTHENTICATED) {
      const response = await get(`${origin}${path}`, {method});
      check(`${method} ${origin}${path} requires auth`, response.status === 401, `expected=401 actual=${response.status}`);
    }
    const callback = await get(`${origin}/auth/github/callback?code=invalid`);
    check(`${origin} callback without transaction rejected`, callback.status === 403, `expected=403 actual=${callback.status}`);
  }

  // Non-canonical origin must hand sign-in to the canonical origin, without
  // starting an OAuth transaction (no GitHub redirect, no cookie) there.
  if (previewOrigin !== canonicalOrigin) {
    const start = await get(`${previewOrigin}/auth/github`);
    const location = start.headers.get('location');
    check('preview /auth/github redirects to canonical origin',
      start.status === 303 && location === `${canonicalOrigin}/auth/github`,
      `expected=303 ${canonicalOrigin}/auth/github actual=${start.status} ${location ?? 'none'}`);
  }

  // Canonical origin starts the GitHub OAuth transaction.
  const start = await get(`${canonicalOrigin}/auth/github`);
  const location = start.headers.get('location') ?? '';
  let authorize = null;
  try { authorize = new URL(location); } catch { /* reported below */ }
  check('canonical /auth/github redirects to GitHub authorize',
    start.status === 303 && authorize?.origin === 'https://github.com' && authorize?.pathname === '/login/oauth/authorize',
    `expected=303 https://github.com/login/oauth/authorize actual=${start.status} ${location || 'none'}`);
  check('authorize redirect_uri is the canonical callback',
    authorize?.searchParams.get('redirect_uri') === `${canonicalOrigin}/auth/github/callback`,
    `expected=${canonicalOrigin}/auth/github/callback actual=${authorize?.searchParams.get('redirect_uri') ?? 'none'}`);
  const setCookie = start.headers.get('set-cookie') ?? '';
  check('canonical /auth/github sets secure transaction cookie',
    /^__Host-badp-oauth-[^=]+=/.test(setCookie) && /;\s*Secure\b/.test(setCookie) && /;\s*HttpOnly\b/.test(setCookie) && /;\s*SameSite=Lax\b/.test(setCookie),
    `set-cookie=${setCookie ? setCookie.replace(/=[^;]*/, '=<redacted>') : 'none'}`);

  // The transaction is single-use: a bad code consumes it, replay is rejected.
  const state = authorize?.searchParams.get('state');
  const cookie = setCookie.split(';')[0];
  if (check('authorize state and transaction cookie present', Boolean(state && cookie.includes('=')), `state=${state ? 'present' : 'missing'}`)) {
    const callbackUrl = `${canonicalOrigin}/auth/github/callback?${new URLSearchParams({state, code: 'badp_invalid_smoke_code'})}`;
    // A well-formed state with a malformed browser cookie must be rejected
    // without touching D1, so this boundary holds even during quota blocks.
    const malformed = await get(callbackUrl, {headers: {Cookie: `__Host-badp-oauth-${state}=malformed`}});
    const malformedReason = (await malformed.text()).match(/\[([a-z0-9_]+)\]/)?.[1] ?? 'none';
    check('canonical callback malformed cookie rejected without DB',
      malformed.status === 403 && malformedReason === 'invalid_oauth_transaction',
      `expected=403 [invalid_oauth_transaction] actual=${malformed.status} [${malformedReason}]`);
    for (const expected of ['oauth_code', 'invalid_oauth_transaction']) {
      const response = await get(callbackUrl, {headers: {Cookie: cookie}});
      const reason = (await response.text()).match(/\[([a-z0-9_]+)\]/)?.[1] ?? 'none';
      // consume() reads D1; when the daily rows-read quota is exhausted the
      // Worker names it d1_quota_deferred. Accept only that explicit reason
      // as a deferred smoke (retry next deploy) — generic oauth_unavailable
      // still fails, so missing secrets/GitHub fetch errors cannot hide.
      const deferred = response.status === 503 && reason === 'd1_quota_deferred';
      check(`canonical callback smoke (${expected})${deferred ? ' deferred: D1 quota' : ''}`,
        deferred || (response.status === 403 && reason === expected),
        `expected=403 [${expected}] or 503 [d1_quota_deferred] actual=${response.status} [${reason}]`);
    }
  }

  if (failures.length) throw Error(`auth boundary verification failed (${failures.length}):\n- ${failures.join('\n- ')}`);
  log('auth boundary verification passed');
  return true;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  verifyAuthBoundary({
    sha: process.env.GITHUB_SHA,
    canonicalOrigin: process.env.AUTH_ORIGIN || CANONICAL_ORIGIN,
    previewOrigin: process.env.PREVIEW_ORIGIN || PREVIEW_ORIGIN,
  }).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}


