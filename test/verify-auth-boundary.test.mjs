import assert from 'node:assert/strict';
import test from 'node:test';
import {CANONICAL_ORIGIN, PREVIEW_ORIGIN, verifyAuthBoundary} from '../scripts/verify-auth-boundary.mjs';

const SHA = 'a'.repeat(40);
const STATE = 's'.repeat(43);

// Simulates the deployed Worker with AUTH_ORIGIN pinned to the canonical
// domain: preview /auth/github hands off to canonical, canonical starts the
// GitHub transaction and consumes it exactly once.
function fakeWorker({canonicalStart, callbackReason} = {}) {
  let consumed = false;
  return async (url, init = {}) => {
    const {origin, pathname} = new URL(url);
    const method = init.method ?? 'GET';
    if (pathname === '/api/health') return Response.json({status: 'ok', version: 'r1-engineering-queue-1', sourceSha: SHA});
    if (pathname === '/') return new Response('<a href="/auth/github">Sign in</a>', {status: 200});
    if (pathname === '/auth/github' && origin === PREVIEW_ORIGIN) {
      return new Response(null, {status: 303, headers: {Location: `${CANONICAL_ORIGIN}/auth/github`}});
    }
    if (pathname === '/auth/github' && origin === CANONICAL_ORIGIN) {
      if (canonicalStart) return canonicalStart();
      const authorize = new URL('https://github.com/login/oauth/authorize');
      authorize.search = new URLSearchParams({client_id: 'x', redirect_uri: `${CANONICAL_ORIGIN}/auth/github/callback`, state: STATE});
      return new Response(null, {status: 303, headers: {
        Location: authorize.href,
        'Set-Cookie': `__Host-badp-oauth-${STATE}=browser; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=600`,
      }});
    }
    if (pathname === '/auth/github/callback') {
      const params = new URL(url).searchParams;
      if (!params.get('state') || (init.headers?.Cookie ?? '').includes('=malformed')) return new Response('Authentication failed [invalid_oauth_transaction].', {status: 403});
      if (callbackReason) return new Response(`Authentication failed [${callbackReason}].`, {status: 503});
      const reason = consumed ? 'invalid_oauth_transaction' : 'oauth_code';
      consumed = true;
      return new Response(`Authentication failed [${reason}].`, {status: 403});
    }
    if (method === 'GET' || method === 'POST') return new Response('Unauthorized', {status: 401});
    return new Response('Not allowed', {status: 405});
  };
}

test('accepts canonical redirect and verifies canonical auth boundary', async () => {
  const lines = [];
  const ok = await verifyAuthBoundary({fetcher: fakeWorker(), sha: SHA, attempts: 1, sleep: async () => {}, log: line => lines.push(line)});
  assert.equal(ok, true);
  assert.ok(lines.some(line => line.includes('preview /auth/github redirects to canonical origin')));
  assert.ok(lines.some(line => line.includes('canonical callback smoke (oauth_code)')));
  assert.ok(!lines.some(line => line.startsWith('FAIL')));
});

test('fails with assertion details when canonical sign-in is unavailable', async () => {
  const fetcher = fakeWorker({canonicalStart: () => new Response('Authentication unavailable', {status: 503})});
  await assert.rejects(
    verifyAuthBoundary({fetcher, sha: SHA, attempts: 1, sleep: async () => {}, log: () => {}}),
    error => /canonical \/auth\/github redirects to GitHub authorize: expected=303 .* actual=503/.test(error.message),
  );
});

test('fails when preview starts OAuth instead of redirecting to canonical', async () => {
  const base = fakeWorker();
  const fetcher = async (url, init) => {
    const {origin, pathname} = new URL(url);
    if (origin === PREVIEW_ORIGIN && pathname === '/auth/github') {
      return new Response(null, {status: 303, headers: {Location: 'https://github.com/login/oauth/authorize?state=x'}});
    }
    return base(url, init);
  };
  await assert.rejects(
    verifyAuthBoundary({fetcher, sha: SHA, attempts: 1, sleep: async () => {}, log: () => {}}),
    /preview \/auth\/github redirects to canonical origin/,
  );
});


test('accepts explicit D1 quota deferral on callback smoke, rejects generic unavailable', async () => {
  const lines = [];
  const ok = await verifyAuthBoundary({fetcher: fakeWorker({callbackReason: 'd1_quota_deferred'}), sha: SHA, attempts: 1, sleep: async () => {}, log: line => lines.push(line)});
  assert.equal(ok, true);
  assert.ok(lines.some(line => line.includes('deferred: D1 quota')));
  await assert.rejects(
    verifyAuthBoundary({fetcher: fakeWorker({callbackReason: 'oauth_unavailable'}), sha: SHA, attempts: 1, sleep: async () => {}, log: () => {}}),
    /canonical callback smoke \(oauth_code\).*actual=503 \[oauth_unavailable\]/,
  );
});
