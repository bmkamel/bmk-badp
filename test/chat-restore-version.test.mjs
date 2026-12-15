import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync, readdirSync} from 'node:fs';
import worker from '../preview/worker.mjs';
import {authStore, schema as authSchema} from '../preview/auth-state.mjs';

// Acceptance test for additive version history: restoring an earlier version adds a
// new version with that version's preview byte-for-byte, and never mutates or deletes
// any existing version. Driven through the real Worker entry point with a signed-in
// account, the same way test/chat-versions.test.mjs exercises the edit loop.
function fixture() {
  const sqlite = new DatabaseSync(':memory:');
  const migrations = new URL('../db/', import.meta.url);
  for (const file of readdirSync(migrations).sort()) sqlite.exec(readFileSync(new URL(file, migrations), 'utf8'));
  const d1 = db => ({
    prepare(sql) { return {bind(...params) { return {
      run: async () => ({meta: {changes: Number(db.prepare(sql).run(...params).changes)}}),
      first: async () => db.prepare(sql).get(...params) ?? null,
      all: async () => ({results: db.prepare(sql).all(...params)}),
    }; }}; },
    async batch(inputs) {
      db.exec('BEGIN');
      try { const out = []; for (const input of inputs) out.push(await input.run()); db.exec('COMMIT'); return out; }
      catch (err) { db.exec('ROLLBACK'); throw err; }
    },
  });
  const authDb = new DatabaseSync(':memory:');
  for (const query of authSchema) authDb.exec(query);
  const env = {GITHUB_ALLOWED_ID: '123', ENGINE_DB: d1(sqlite), GITHUB_CLIENT_ID: 'fixture', GITHUB_CLIENT_SECRET: 'fixture',
    SESSION_SECRET: 'only-a-local-fixture-and-not-a-secret', AUTH_DB: {
      prepare(query) { return {bind(...args) { return {
        run: async () => authDb.prepare(query).run(...args),
        first: async () => authDb.prepare(query).get(...args) ?? null,
      }; }}; },
    }};
  return {env, close() { sqlite.close(); authDb.close(); }};
}

const origin = 'https://example.com';
async function signedIn(env) {
  const session = await authStore(env.AUTH_DB).createSession('123');
  return (path, {method = 'GET', body, cookie = true} = {}) => worker.fetch(new Request(origin + path, {method,
    headers: {...(cookie ? {Cookie: '__Host-badp-session=' + session} : {}), Origin: origin, 'Content-Type': 'application/json'},
    body: body && JSON.stringify(body)}), env);
}
const preview = (call, id) => call('/api/chat/' + id + '/preview/inline').then(r => r.text());

test('restoring an earlier version adds a new version with its content and leaves later versions intact', async () => {
  const {env, close} = fixture();
  try {
    const call = await signedIn(env);
    // v1: a fresh preview.
    const v1 = crypto.randomUUID();
    assert.equal((await call('/api/chat', {method: 'POST', body: {id: v1, prompt: 'Design a landing page for a Cairo bakery'}})).status, 202);
    const p1 = await preview(call, v1);

    // v2: edit v1's one visible element, so v2's preview differs from v1's.
    const v2 = crypto.randomUUID();
    assert.equal((await call('/api/chat', {method: 'POST', body: {id: v2, prompt: 'Change the title to "Cairo Bakery"', editOf: v1}})).status, 202);
    const p2 = await preview(call, v2);
    assert.notEqual(p2, p1, 'the edit produced a different preview');

    // v3: restore v1 after v2 exists.
    const v3 = crypto.randomUUID();
    const restored = await call('/api/chat', {method: 'POST', body: {id: v3, prompt: 'Restore the first version', restoreOf: v1}});
    assert.equal(restored.status, 202);
    const p3 = await preview(call, v3);

    // Byte comparison of all three previews.
    assert.equal(p3, p1, 'the restored version reproduces the restored version byte-for-byte');
    assert.equal(await preview(call, v2), p2, 'the later version v2 is left intact');
    assert.equal(await preview(call, v1), p1, 'the restored source v1 is left intact');

    // Lineage: v3 links back to v1 in both the list and the detail view.
    const {tasks} = await (await call('/api/chat')).json();
    assert.equal(tasks.find(t => t.id === v3).versionOf, v1, 'the restored version is linked to its source');
    assert.equal(tasks.find(t => t.id === v3).state, 'review', 'the restored version reports its real review status');
    assert.equal((await (await call('/api/chat/' + v3)).json()).versionOf, v1);
  } finally { close(); }
});

test('a restore is authenticated, bounded and refuses an invalid or non-review base', async () => {
  const {env, close} = fixture();
  try {
    const call = await signedIn(env);
    const v1 = crypto.randomUUID();
    await call('/api/chat', {method: 'POST', body: {id: v1, prompt: 'Design a page'}});

    const body = (extra = {}) => ({id: crypto.randomUUID(), prompt: 'Restore it', restoreOf: v1, ...extra});
    assert.equal((await call('/api/chat', {method: 'POST', body: body(), cookie: false})).status, 401, 'a restore requires the session');
    assert.equal((await call('/api/chat', {method: 'POST', body: {id: crypto.randomUUID(), prompt: 'Restore it', restoreOf: 'not-a-uuid'}})).status, 400);
    assert.equal((await call('/api/chat', {method: 'POST', body: {id: crypto.randomUUID(), prompt: 'Restore it', restoreOf: crypto.randomUUID()}})).status, 409,
      'only an existing version in review can be restored');
    assert.equal((await call('/api/chat', {method: 'POST', body: body({editOf: v1})})).status, 400, 'a request cannot be both an edit and a restore');
    assert.equal((await call('/api/chat', {method: 'POST', body: body({attachment: {name: 'x.txt', text: 'x'}})})).status, 400, 'a restore carries no attachment');

    // A restore of a restore is itself a valid review version that can be restored again.
    const v2 = crypto.randomUUID();
    assert.equal((await call('/api/chat', {method: 'POST', body: {id: v2, prompt: 'Restore it', restoreOf: v1}})).status, 202);
    const v3 = crypto.randomUUID();
    assert.equal((await call('/api/chat', {method: 'POST', body: {id: v3, prompt: 'Restore it again', restoreOf: v2}})).status, 202);
    assert.equal(await preview(call, v3), await preview(call, v1), 'restoring a restored version reproduces the original content');
  } finally { close(); }
});
