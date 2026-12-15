import {authConfig,configured} from './auth.mjs';
import {authOrigins, beginOAuth, callbackFor, exchangeIdentity} from './oauth.mjs';
import {authStore, oauthLifetimeMs} from './auth-state.mjs';
import {isD1QuotaError} from '../src/d1-read-economy.mjs';

const sessionCookie = '__Host-badp-session';
const headers = {'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff'};
const cookie = (name, value, age) => name+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+age;
const transactionCookie = state => '__Host-badp-oauth-'+state;

function read(request, name) {
  const matches = (request.headers.get('Cookie') ?? '').split(';').map(value => value.trim())
    .filter(value => value.startsWith(name+'='));
  return matches.length === 1 ? matches[0].slice(name.length+1) : null;
}

function redirect(location, cookies = []) {
  const responseHeaders = new Headers({...headers, Location: location});
  for (const value of cookies) responseHeaders.append('Set-Cookie', value);
  return new Response(null, {status: 303, headers: responseHeaders});
}

const failures = Object.freeze({
  invalid_oauth_transaction: 'Start again from the BADP homepage and complete sign-in in the same browser.',
  oauth_code: 'GitHub could not accept this sign-in request. Start again from the BADP homepage.',
  oauth_email: 'Verify your primary email on GitHub and try again.',
  account_not_authorized: 'Sign in using the GitHub account authorized for BADP.',
  oauth_credentials: 'BADP could not authenticate its GitHub application.',
  oauth_redirect: 'GitHub rejected the BADP callback address.',
  oauth_exchange_failed: 'BADP could not complete the GitHub sign-in.',
  identity_failed: 'BADP could not verify your GitHub account.',
  d1_quota_deferred: 'Sign-in is temporarily deferred while the database daily quota resets. Try again later.',
});

export const authReady = env => configured(env) && Boolean(env.AUTH_DB?.prepare);

export async function authenticated(request, env) {
  try {
    return authReady(env) && await authStore(env.AUTH_DB).verify(read(request, sessionCookie), authConfig(env).allowedId);
  } catch {
    return false;
  }
}

export async function authRoute(request, env, fetcher = (...args) => globalThis.fetch(...args)) {
  const url = new URL(request.url);
  if (!url.pathname.startsWith('/auth/')) return null;
  if (!authOrigins.includes(url.origin)) return new Response('Authentication unavailable on this domain. Sign in at https://badp.bmknexus.com', {status: 503, headers});
  // The GitHub OAuth app callback is /auth/github/callback (that exact
  // redirect_uri is sent by beginOAuth); /auth/callback is accepted as an
  // alias so stale links fail controlled instead of 405/503. A callback
  // without a well-formed state is rejected before the configuration gate:
  // malformed callbacks must always get 403, never 503 oauth_unavailable,
  // even if bindings or D1 are unavailable.
  const isCallback = url.pathname === '/auth/github/callback' || url.pathname === '/auth/callback';
  if (isCallback && request.method === 'GET') {
    const state = url.searchParams.get('state') ?? '';
    const code = url.searchParams.get('code') ?? '';
    const browser = read(request, transactionCookie(state)) ?? read(request, '__Host-badp-oauth');
    // Malformed state/code/browser-cookie are rejected before any D1 access:
    // consume() must never be the first validator, otherwise a D1 quota
    // block turns a controlled 403 into 503 oauth_unavailable.
    if (!/^[-_a-zA-Z0-9]{43}$/.test(state) || !code || code.length > 512 || !/^[a-f0-9]{64}$/.test(browser ?? '')) {
      return new Response(`Authentication failed [invalid_oauth_transaction]. ${failures.invalid_oauth_transaction}`, {status: 403, headers});
    }
  }
  if (!authReady(env)) return new Response('Authentication unavailable', {status: 503, headers});
  // A GitHub OAuth app has exactly one callback URL. When AUTH_ORIGIN pins the
  // canonical origin, start sign-in there so the transaction cookie and the
  // callback share a host; otherwise derive the callback from this origin.
  const canonical = authOrigins.includes(env.AUTH_ORIGIN) ? env.AUTH_ORIGIN : url.origin;
  if (url.pathname === '/auth/github' && request.method === 'GET' && url.origin !== canonical) return redirect(canonical + '/auth/github');
  const callback = callbackFor(url.origin);
  try {
    const store = authStore(env.AUTH_DB);
    if (url.pathname === '/auth/github' && request.method === 'GET') {
      const transaction = await beginOAuth(env, callback);
      const browser = await store.start(transaction);
      return redirect(transaction.url, [cookie(transactionCookie(transaction.state), browser, oauthLifetimeMs / 1000)]);
    }
    if (isCallback && request.method === 'GET') {
      const state = url.searchParams.get('state');
      if (!/^[-_a-zA-Z0-9]{43}$/.test(state ?? '')) throw Error('invalid_oauth_transaction');
      const key = transactionCookie(state);
      const transaction = await store.consume(state, read(request, key) ?? read(request, '__Host-badp-oauth'));
      const account = await exchangeIdentity({code: url.searchParams.get('code'), state, transaction, env, callback, fetcher});
      const session = await store.createSession(account);
      return redirect('/dashboard', [cookie(key, '', 0), cookie(sessionCookie, session, 3600)]);
    }
    if (url.pathname === '/auth/logout' && request.method === 'POST' && authOrigins.includes(request.headers.get('Origin'))) {
      await store.revoke(read(request, sessionCookie));
      return redirect('/', [cookie(sessionCookie, '', 0)]);
    }
    return new Response('Not allowed', {status: 405, headers});
  } catch (error) {
    // A D1 rows-read quota block inside consume()/createSession() is a
    // deferral, not an auth failure: name it distinctly so deploy smoke can
    // accept only this reason (never generic oauth_unavailable, which could
    // mask missing secrets or a failed GitHub fetch).
    const reason = Object.hasOwn(failures, error?.message) ? error.message
      : isD1QuotaError(error) ? 'd1_quota_deferred' : 'oauth_unavailable';
    const message = failures[reason] ?? 'BADP could not complete sign-in. Try again from the BADP homepage.';
    return new Response(`Authentication failed [${reason}]. ${message}`, {status: reason === 'oauth_unavailable' || reason === 'd1_quota_deferred' ? 503 : 403, headers});
  }
}




