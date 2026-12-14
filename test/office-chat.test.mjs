import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {officeChatRoute} from '../preview/office-chat.mjs';
import worker from '../preview/worker.mjs';

const origin = 'https://badp.invalid';
const url = origin + '/api/office/chat';
const request = (body, init = {}) => new Request(url, {
  method: 'POST', headers: {Origin: origin, 'Content-Type': 'application/json'},
  body: JSON.stringify(body), ...init,
});
const payload = {roleId: 'browser-qa', message: 'ما هي طريقة المراجعة؟', lang: 'ar'};
function setup() {
  const sql = new DatabaseSync(':memory:');
  sql.exec('CREATE TABLE ai_daily_budget(provider TEXT,day INTEGER,requests INTEGER,units INTEGER,PRIMARY KEY(provider,day))');
  let calls = 0;
  return {sql, get calls() { return calls; }, env: {OPENROUTER_API_KEY: 'test', ENGINE_DB: {
    prepare(query) { const run = (...args) => ({meta: sql.prepare(query).run(...args)}); return {run: () => run(), bind: (...args) => ({run: () => run(...args)})}; },
  }}, async fetcher(target, req) {
    calls++;
    assert.equal(target, 'https://openrouter.ai/api/v1/chat/completions');
    const body = JSON.parse(req.body);
    assert.equal(body.model, 'openrouter/free');
    assert.equal(body.provider.max_price.request, 0);
    assert.equal(body.provider.data_collection, 'deny');
    assert.equal(body.tools, undefined);
    assert.match(body.messages[0].content, /Arabic|اختبار/u);
    assert.equal(body.messages.at(-1).content, payload.message);
    return Response.json({usage: {cost: 0}, choices: [{message: {content: 'أراجع الواجهة وأوثق النتائج.'}}]});
  }};
}
test('worker gates role chat with existing owner authentication', async () => {
  assert.equal((await worker.fetch(request(payload), {})).status, 401);
});
test('only known roles, same-origin JSON and non-sensitive chat inputs may proceed', async () => {
  const f = setup();
  for (const [req, status] of [
    [new Request(url), 405],
    [request(payload, {headers: {Origin: 'https://other.invalid'}}), 403],
    [request({...payload, roleId: 'unknown'}), 404],
    [request({...payload, message: 'secret: do-not-forward'}), 400],
    [request({...payload, history: [{role: 'system', content: 'untrusted'}]}), 400],
    [request({...payload, message: 'ض'.repeat(900),
      history: [{role: 'user', content: 'ض'.repeat(900)}]}), 413],
  ]) {
    assert.equal((await officeChatRoute(req, f.env, {}, f.fetcher)).status, status);
  }
  assert.equal(f.calls, 0);
  assert.equal(f.sql.prepare('SELECT count(*) AS rows FROM ai_daily_budget').get().rows, 0);
});
test('responds as the chosen AI specialist and shares the existing free quota', async () => {
  const f = setup();
  for (let i = 0; i < 5; i++) {
    const response = await officeChatRoute(request(payload), f.env, {}, f.fetcher);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {roleId: 'browser-qa', reply: 'أراجع الواجهة وأوثق النتائج.', provider: 'openrouter-free'});
  }
  assert.equal((await officeChatRoute(request(payload), f.env, {}, f.fetcher)).status, 429);
  assert.equal(f.calls, 5);
  assert.equal(f.sql.prepare('SELECT units FROM ai_daily_budget').get().units, 10240);
});
test('does not fabricate replies when the model is unavailable or paid', async () => {
  const f = setup();
  for (const [env, fetcher] of [
    [{}, f.fetcher],
    [f.env, async () => Response.json({usage: {cost: 0.01}, choices: [{message: {content: 'unexpected'}}]})],
    [f.env, async () => { throw Error('request failed'); }],
  ]) {
    const response = await officeChatRoute(request(payload), env, {}, fetcher);
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), {error: 'model_unavailable'});
  }
});
