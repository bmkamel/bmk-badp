import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync, readdirSync} from 'node:fs';
import {chatRoute} from '../preview/chat.mjs';
import worker from '../preview/worker.mjs';
import {authStore, schema as authSchema} from '../preview/auth-state.mjs';
import {chatPage} from '../preview/chat-page.mjs';

test('Arabic chat request runs the real engine and saves safe preview and checks', async () => {
  const sqlite = new DatabaseSync(':memory:');
  try {
    const migrations = new URL('../db/', import.meta.url);
    for (const file of readdirSync(migrations).sort()) sqlite.exec(readFileSync(new URL(file, migrations), 'utf8'));
    const env = {GITHUB_ALLOWED_ID: '123', ENGINE_DB: {
      prepare(sql) { return {bind(...params) { return {
        run: async () => ({meta: {changes: Number(sqlite.prepare(sql).run(...params).changes)}}),
        first: async () => sqlite.prepare(sql).get(...params) ?? null,
        all: async () => ({results: sqlite.prepare(sql).all(...params)}),
      }; }}; },
      async batch(inputs) {
        sqlite.exec('BEGIN');
        try {
          const results = [];
          for (const input of inputs) results.push(await input.run());
          sqlite.exec('COMMIT');
          return results;
        } catch (err) { sqlite.exec('ROLLBACK'); throw err; }
      },
    }};
    const origin = 'https://example.com';
    const id = crypto.randomUUID();
    const run = (path, method = 'GET', body, site = origin) => chatRoute(new Request(origin+'/api/chat'+path, {
      method, headers: {Origin: site, 'Content-Type': 'application/json'}, body: body && JSON.stringify(body),
    }), env, null, {});
    const payload = {id, prompt: 'أنشئ صفحة تعريف بالمشروع', attachment: {name: 'brief.md', text: '<script>alert(1)</script>'}};
    assert.equal((await run('', 'POST', payload, 'https://elsewhere.example')).status, 403);
    assert.equal((await run('', 'POST', payload)).status, 202);
    assert.equal((await run('', 'POST', payload)).status, 202);
    const tasks = await (await run('')).json();
    assert.equal(tasks.tasks.length, 1);
    assert.equal(tasks.tasks[0].state, 'review');
    const detail = await (await run('/'+id)).json();
    assert.equal(detail.checks.length, 4);
    assert.ok(detail.checks.every(check => check.passed));
    assert.equal(detail.state, 'review');
    assert.equal(detail.stage, 'review');
    assert.deepEqual(detail.checks.map(check => check.name), [
      'entrypoint','document_title','main_landmark','offline_static_only',
    ]);
    assert.equal(Object.hasOwn(detail,'deployment'), false);
    const preview = await run('/'+id+'/preview');
    assert.match(preview.headers.get('Content-Security-Policy'), /sandbox/);
    const markup = await preview.text();
    assert.match(markup, /dir="rtl"/);
    assert.match(markup, /&lt;script&gt;/);
    assert.doesNotMatch(markup, /<\/?script\b[^>]*>/i);
    assert.match(markup, /نموذج أولي تفاعلي · غير منشور/);
    assert.equal((markup.match(/<details(?: open)?>/g) ?? []).length, 3);
    assert.match(markup, /<details><summary>المساعدة<\/summary>/);
    assert.doesNotMatch(markup, /<(?:script|form)\b|\sonclick=/i);
    assert.match(preview.headers.get('Content-Security-Policy'), /frame-ancestors 'none'/);
    assert.equal(preview.headers.get('X-Frame-Options'), 'DENY');
    const inlineUrl = origin + '/api/chat/' + id + '/preview/inline';
    const authDb = new DatabaseSync(':memory:');
    try {
      for (const query of authSchema) authDb.exec(query);
      const authEnv = {...env, GITHUB_CLIENT_ID: 'fixture', GITHUB_CLIENT_SECRET: 'fixture',
        SESSION_SECRET: 'only-a-local-fixture-and-not-a-secret', AUTH_DB: {
          prepare(query) {return {bind(...args) {return {
            run: async () => authDb.prepare(query).run(...args),
            first: async () => authDb.prepare(query).get(...args) ?? null,
          }; }}; },
        }};
      const session = await authStore(authEnv.AUTH_DB).createSession('123');
      const privateRequest = url => new Request(url, {headers:{Cookie:'__Host-badp-session='+session}});
      const anonymous = await worker.fetch(new Request(inlineUrl), authEnv);
      assert.equal(anonymous.status, 401);
      const framed = await worker.fetch(privateRequest(inlineUrl), authEnv);
      assert.equal(framed.status, 200);
      assert.equal(framed.headers.get('Cache-Control'), 'no-store');
      assert.equal(framed.headers.get('X-Frame-Options'), 'SAMEORIGIN');
      assert.equal(framed.headers.get('Content-Security-Policy'),
        "sandbox; default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'");
      assert.equal(await framed.text(), markup);
      const detailUrl = origin + '/api/chat/' + id;
      assert.equal((await worker.fetch(new Request(detailUrl), authEnv)).status, 401);
      const response = await worker.fetch(privateRequest(detailUrl), authEnv);
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('Cache-Control'), 'no-store');
      assert.deepEqual(await response.json(), detail);
      const dashboard = await worker.fetch(privateRequest(origin+'/dashboard'),authEnv);
      assert.match(dashboard.headers.get('Content-Security-Policy'), /frame-src 'self'/);
      assert.match(dashboard.headers.get('Content-Security-Policy'), /frame-ancestors 'none'/);
    } finally { authDb.close(); }
    assert.equal((await run('/not-a-task/preview/inline')).status, 404);
    assert.equal((await run('/'+id+'/preview/inline', 'POST')).status, 405);
    const parked = crypto.randomUUID();
    sqlite.prepare("INSERT INTO chat_tasks (id,owner,prompt,state) VALUES (?,?,?,'queued')")
      .run(parked, '123', 'Create an HTML preview');
    assert.equal((await run('/'+parked+'/preview/inline')).status, 404);
    assert.equal((await run('/'+parked+'/pause', 'POST')).status, 202);
    assert.equal((await (await run('/'+parked)).json()).state, 'paused');
    assert.equal((await run('/'+parked+'/resume', 'POST')).status, 202);
    assert.equal((await (await run('/'+parked)).json()).state, 'review');
    for (const [prompt, kind, evidence] of [
      ['أعد تقرير المهام', 'report', 'أعداد مهام BADP'],
      ['أصلح خطأ في المستودع', 'code', 'لم يُرسل تعديل'],
      ['ما الخطوة التالية؟', 'general', 'معالجة الطلب'],
    ]) {
      const taskId = crypto.randomUUID();
      assert.equal((await run('', 'POST', {id: taskId, prompt})).status, 202);
      assert.equal((await (await run('')).json()).tasks.find(row => row.id === taskId).kind, kind);
      const result = await run('/'+taskId+'/preview');
      assert.equal(result.status, 200);
      assert.match(await result.text(), new RegExp(evidence));
    }
    const originalFetch = globalThis.fetch;
    sqlite.exec('CREATE TABLE ai_daily_budget (provider TEXT, day INTEGER, requests INTEGER, units INTEGER, PRIMARY KEY(provider,day))');
    try {
      env.OPENROUTER_API_KEY = 'test-only';
      globalThis.fetch = async (_url, options) => {
        const body = JSON.parse(options.body);
        assert.equal(body.model, 'openrouter/free');
        assert.equal(body.provider.max_price.request, 0);
        assert.doesNotMatch(JSON.stringify(body), /private attachment contents/);
        return Response.json({usage:{cost:0}, choices:[{message:{content:'Draft: fetch(input)'}}]});
      };
      const aiId = crypto.randomUUID();
      assert.equal((await run('', 'POST', {id:aiId,prompt:'Implement a code helper',allowAi:true,
        attachment:{name:'private.txt',text:'private attachment contents'}})).status, 202);
      assert.match(await (await run('/'+aiId+'/preview')).text(), /Draft: fetch&#40;input\)/);
    } finally {
      globalThis.fetch = originalFetch;
    }
    env.GITHUB_ALLOWED_ID = '456';
    assert.equal((await run('/'+id)).status, 404);
    assert.equal((await run('/'+id+'/preview/inline')).status, 404);
    assert.match(chatPage('ar'), /dir="rtl"/);
  } finally {
    sqlite.close();
  }
});
