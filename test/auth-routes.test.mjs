import test from 'node:test';import assert from 'node:assert/strict';import {authRoute,authenticated} from '../preview/auth-routes.mjs';const origin='https://badp-r1-preview.bmkamel.workers.dev';test('unconfigured routes fail closed',async()=>{assert.equal((await authRoute(new Request(origin+'/auth/github'),{})).status,503);assert.equal(await authenticated(new Request(origin+'/dashboard',{headers:{Cookie:'__Host-badp-session=fake'}}),{}),false);assert.equal(await authRoute(new Request(origin+'/'),{}),null);});
import {DatabaseSync} from 'node:sqlite';
import {schema} from '../preview/auth-state.mjs';

test('the callback uses the initiating attempt when two OAuth tabs are open', async () => {
  const sqlite = new DatabaseSync(':memory:');
  try {
    for (const sql of schema) sqlite.exec(sql);
    const env = {
      GITHUB_CLIENT_ID: 'test', GITHUB_CLIENT_SECRET: 'test',
      SESSION_SECRET: 'x'.repeat(32), GITHUB_ALLOWED_ID: '123',
      AUTH_DB: {prepare(sql) { return {bind(...args) { return {
        run: async () => sqlite.prepare(sql).run(...args),
        first: async () => sqlite.prepare(sql).get(...args) ?? null,
      }; }}; }},
    };
    const start = async () => {
      const response = await authRoute(new Request(origin+'/auth/github'), env);
      const state = new URL(response.headers.get('Location')).searchParams.get('state');
      return {state, cookie: response.headers.get('Set-Cookie').split(';')[0]};
    };
    const first = await start();
    const second = await start();
    const request = new Request(origin+'/auth/github/callback?code=test&state='+first.state, {
      headers: {Cookie: first.cookie+'; '+second.cookie},
    });
    const provider = async url => url.endsWith('/user')
      ? Response.json({id: 123})
      : Response.json({access_token: 'example'});
    const callback = await authRoute(request, env, provider);
    assert.equal(callback.status, 303);
    assert.equal(callback.headers.get('Location'), '/dashboard');
    const session = callback.headers.getSetCookie().find(cookie => cookie.startsWith('__Host-badp-session='));
    assert.equal(await authenticated(new Request(origin+'/dashboard', {
      headers: {Cookie: session.split(';')[0]},
    }), env), true);
    assert.match(await (await authRoute(request, env, provider)).text(), /invalid_oauth_transaction/);
  } finally {
    sqlite.close();
  }
});


test('custom domain derives its own OAuth callback; unknown origins fail closed', async () => {
  const sqlite = new DatabaseSync(':memory:');
  try {
    for (const sql of schema) sqlite.exec(sql);
    const env = {
      GITHUB_CLIENT_ID: 'test', GITHUB_CLIENT_SECRET: 'test',
      SESSION_SECRET: 'test-session-secret-at-least-32-bytes!',
      GITHUB_ALLOWED_ID: '123',
      AUTH_DB: {prepare(sql) { return {bind(...args) { return {
        run: async () => sqlite.prepare(sql).run(...args),
        first: async () => sqlite.prepare(sql).get(...args) ?? null,
      }; }}; }},
    };
    const start = await authRoute(new Request('https://badp.bmknexus.com/auth/github'), env);
    assert.equal(start.status, 303);
    assert.equal(new URL(start.headers.get('Location')).searchParams.get('redirect_uri'),
      'https://badp.bmknexus.com/auth/github/callback');
    const unknown = await authRoute(new Request('https://evil.example/auth/github'), env);
    assert.equal(unknown.status, 503);
    assert.match(await unknown.text(), /badp\.bmknexus\.com/);
    const pinned = await authRoute(new Request(origin+'/auth/github'),
      {...env, AUTH_ORIGIN: 'https://badp.bmknexus.com'});
    assert.equal(pinned.status, 303);
    assert.equal(pinned.headers.get('Location'), 'https://badp.bmknexus.com/auth/github');
  } finally {
    sqlite.close();
  }
});


test('callback without state is a controlled 403 on both origins, even unconfigured', async () => {
  for (const o of ['https://badp.bmknexus.com', origin]) {
    for (const path of ['/auth/github/callback?code=invalid', '/auth/callback?code=invalid', '/auth/github/callback']) {
      const response = await authRoute(new Request(o + path), {});
      assert.equal(response.status, 403, o + path);
      assert.match(await response.text(), /invalid_oauth_transaction/);
    }
  }
});

test('CLIENT_ID/CLIENT_SECRET aliases work; redirect_uri stays /auth/github/callback', async () => {
  const sqlite = new DatabaseSync(':memory:');
  try {
    for (const sql of schema) sqlite.exec(sql);
    const env = {
      CLIENT_ID: 'test', CLIENT_SECRET: 'test',
      SESSION_SECRET: 'test-session-secret-at-least-32-bytes!',
      GITHUB_ALLOWED_ID: 123,
      AUTH_ORIGIN: 'https://badp.bmknexus.com',
      AUTH_DB: {prepare(sql) { return {bind(...args) { return {
        run: async () => sqlite.prepare(sql).run(...args),
        first: async () => sqlite.prepare(sql).get(...args) ?? null,
      }; }}; }},
    };
    const start = await authRoute(new Request('https://badp.bmknexus.com/auth/github'), env);
    assert.equal(start.status, 303);
    const authorize = new URL(start.headers.get('Location'));
    assert.equal(authorize.searchParams.get('redirect_uri'),
      'https://badp.bmknexus.com/auth/github/callback');
    const state = authorize.searchParams.get('state');
    const cookie = start.headers.get('Set-Cookie').split(';')[0];
    const provider = async url => url.endsWith('/user')
      ? Response.json({id: 123})
      : Response.json({access_token: 'example'});
    // Alias callback path completes the same transaction; exchange still
    // sends the canonical redirect_uri GitHub was given at authorize time.
    const callback = await authRoute(new Request(
      'https://badp.bmknexus.com/auth/callback?code=test&state=' + state,
      {headers: {Cookie: cookie}}), env, provider);
    assert.equal(callback.status, 303);
    assert.equal(callback.headers.get('Location'), '/dashboard');
  } finally {
    sqlite.close();
  }
});


test('malformed callback rejected before D1; D1 quota in consume is named deferral', async () => {
  let dbCalls = 0;
  const env = {
    GITHUB_CLIENT_ID: 'test', GITHUB_CLIENT_SECRET: 'test',
    SESSION_SECRET: 'x'.repeat(40), GITHUB_ALLOWED_ID: '123',
    AUTH_DB: {prepare() { dbCalls++; return {bind() { return {
      run: async () => { throw Error('D1 429: rows read daily limit quota'); },
      first: async () => { throw Error('D1 429: rows read daily limit quota'); },
    }; }}; }},
  };
  const state = 's'.repeat(43);
  const malformed = await authRoute(new Request(
    'https://badp.bmknexus.com/auth/github/callback?code=test&state=' + state,
    {headers: {Cookie: `__Host-badp-oauth-${state}=malformed`}}), env);
  assert.equal(malformed.status, 403);
  assert.match(await malformed.text(), /invalid_oauth_transaction/);
  assert.equal(dbCalls, 0);
  const noCode = await authRoute(new Request(
    'https://badp.bmknexus.com/auth/github/callback?state=' + state,
    {headers: {Cookie: `__Host-badp-oauth-${state}=${'a'.repeat(64)}`}}), env);
  assert.equal(noCode.status, 403);
  assert.equal(dbCalls, 0);
  const deferred = await authRoute(new Request(
    'https://badp.bmknexus.com/auth/github/callback?code=test&state=' + state,
    {headers: {Cookie: `__Host-badp-oauth-${state}=${'a'.repeat(64)}`}}), env);
  assert.equal(deferred.status, 503);
  assert.match(await deferred.text(), /d1_quota_deferred/);
});
