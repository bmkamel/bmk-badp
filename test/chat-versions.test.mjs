import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync, readdirSync} from 'node:fs';
import worker from '../preview/worker.mjs';
import {authStore, schema as authSchema} from '../preview/auth-state.mjs';
import {chatPage, chatScript} from '../preview/chat-page.mjs';

// Acceptance test for the first prompt -> preview -> edit loop, driven through
// the real Worker entry point with a synthetic signed-in account.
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
  const call = (path, {method = 'GET', body, cookie = true} = {}) => worker.fetch(new Request(origin + path, {method,
    headers: {...(cookie ? {Cookie: '__Host-badp-session=' + session} : {}), Origin: origin, 'Content-Type': 'application/json'},
    body: body && JSON.stringify(body)}), env);
  return call;
}
const heading = html => /<h1>([^<]*)<\/h1>/.exec(html)?.[1];
const withoutHeading = html => html.replace(/<h1>[^<]*<\/h1>/, '<h1></h1>');

for (const {lang, prompt, edit, expected, dir} of [
  {lang: 'en', prompt: 'Design a landing page for a Cairo bakery', edit: 'Change the title to "Cairo Bakery"', expected: 'Cairo Bakery', dir: 'ltr'},
  {lang: 'ar', prompt: 'صمم صفحة تعريف لمخبز في القاهرة', edit: 'غيّر العنوان إلى «مخبز القاهرة»', expected: 'مخبز القاهرة', dir: 'rtl'},
]) test(lang + ': a second prompt edits one visible element into a new version and preserves the original', async () => {
  const {env, close} = fixture();
  try {
    const call = await signedIn(env);
    const original = crypto.randomUUID();
    assert.equal((await call('/api/chat', {method: 'POST', body: {id: original, prompt}})).status, 202);
    const before = await (await call('/api/chat/' + original + '/preview/inline')).text();
    assert.match(before, new RegExp('dir="' + dir + '"'));

    const version = crypto.randomUUID();
    const created = await call('/api/chat', {method: 'POST', body: {id: version, prompt: edit, editOf: original}});
    assert.equal(created.status, 202);

    const {tasks} = await (await call('/api/chat')).json();
    const row = tasks.find(task => task.id === version);
    assert.equal(row.versionOf, original, 'the new version is linked to the one it edits');
    assert.equal(row.state, 'review', 'the new version reports its real review status');
    assert.equal(tasks.find(task => task.id === original).versionOf, null);
    assert.equal(tasks.find(task => task.id === original).state, 'review');

    const detail = await (await call('/api/chat/' + version)).json();
    assert.equal(detail.versionOf, original);
    assert.ok(detail.checks.length > 0 && detail.checks.every(check => check.passed), 'the version passed the same static checks');

    const after = await (await call('/api/chat/' + version + '/preview/inline')).text();
    assert.equal(heading(after), expected, 'the visible title changed');
    assert.equal(withoutHeading(after), withoutHeading(before), 'nothing else changed');
    assert.equal(await (await call('/api/chat/' + original + '/preview/inline')).text(), before, 'the original version is unchanged');

    const restored = crypto.randomUUID();
    assert.equal((await call('/api/chat', {method: 'POST', body: {id: restored, prompt: 'Restore it', restoreOf: original}})).status, 202);
    assert.equal(await (await call('/api/chat/' + restored + '/preview/inline')).text(), before);
    assert.equal(await (await call('/api/chat/' + version + '/preview/inline')).text(), after);
    assert.equal((await (await call('/api/chat/' + restored)).json()).versionOf, original);
  } finally { close(); }
});

test('edits stay private, bounded and escaped', async () => {
  const {env, close} = fixture();
  try {
    const call = await signedIn(env);
    const original = crypto.randomUUID();
    await call('/api/chat', {method: 'POST', body: {id: original, prompt: 'Design a page'}});
    const editBody = id => ({id, prompt: 'Change the title to "<script>alert(1)</script>"', editOf: original});

    assert.equal((await call('/api/chat', {method: 'POST', body: editBody(crypto.randomUUID()), cookie: false})).status, 401);
    const escaped = crypto.randomUUID();
    assert.equal((await call('/api/chat', {method: 'POST', body: editBody(escaped)})).status, 202);
    const html = await (await call('/api/chat/' + escaped + '/preview/inline')).text();
    assert.doesNotMatch(html, /<script/i);
    assert.equal((await call('/api/chat/' + escaped + '/preview/inline', {cookie: false})).status, 401);

    assert.equal((await call('/api/chat', {method: 'POST', body: {id: crypto.randomUUID(), prompt: 'Make it nicer', editOf: original}})).status, 400,
      'an edit the bounded editor cannot apply is refused, not guessed');
    assert.equal((await call('/api/chat', {method: 'POST', body: {id: crypto.randomUUID(), prompt: 'Change the title to "X"', editOf: crypto.randomUUID()}})).status, 409,
      'only an existing version in review can be edited');
    assert.equal((await call('/api/chat', {method: 'POST', body: {id: crypto.randomUUID(), prompt: 'Change the title to "X"', editOf: 'not-a-uuid'}})).status, 400);
    assert.equal((await call('/api/chat', {method: 'POST', body: {id: crypto.randomUUID(), prompt: 'Restore it', restoreOf: crypto.randomUUID()}})).status, 409);
  } finally { close(); }
});

test('the workspace offers the edit control in Arabic and English and shows version lineage', () => {
  for (const [lang, label] of [['ar', 'تعديل هذه النسخة'], ['en', 'Edit this version']]) {
    const page = chatPage(lang);
    assert.match(page, /id="workspace-edit-form"/);
    assert.match(page, /id="workspace-edit-input"[^>]*maxlength="200"/);
    assert.ok(page.includes(label), lang);
  }
  assert.match(chatScript, /editOf/);
  assert.match(chatScript, /versionOf/);
});

test('the bounded editor also changes the lead paragraph and leaves the title intact', async () => {
  const {env, close} = fixture();
  try {
    const call = await signedIn(env);
    const original = crypto.randomUUID();
    await call('/api/chat', {method: 'POST', body: {id: original, prompt: 'Design a page'}});
    const before = await (await call('/api/chat/' + original + '/preview/inline')).text();
    const version = crypto.randomUUID();
    assert.equal((await call('/api/chat', {method: 'POST', body: {id: version, prompt: 'Change the description to "Hi"', editOf: original}})).status, 202);
    const after = await (await call('/api/chat/' + version + '/preview/inline')).text();
    assert.match(after, /<p dir="auto">Hi<\/p>/);
    assert.equal(heading(after), heading(before));
  } finally { close(); }
});
