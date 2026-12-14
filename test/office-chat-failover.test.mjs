import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {officeChatRoute} from '../preview/office-chat.mjs';

// Role chat must not go dark when one free provider hiccups: it falls back to
// Cloudflare Workers AI through the Worker's own binding (no extra secret),
// within a small daily cap, and never fabricates a reply.
const origin = 'https://badp.invalid';
const request = body => new Request(origin + '/api/office/chat', {
  method: 'POST', headers: {Origin: origin, 'Content-Type': 'application/json'}, body: JSON.stringify(body),
});
const payload = {roleId: 'browser-qa', message: 'How do you review a page?', lang: 'en'};
function setup(openrouter) {
  const sql = new DatabaseSync(':memory:');
  sql.exec('CREATE TABLE ai_daily_budget(provider TEXT,day INTEGER,requests INTEGER,units INTEGER,PRIMARY KEY(provider,day))');
  const seen = {openrouter: 0, ai: 0, aiInput: null, body: null};
  const env = {
    OPENROUTER_API_KEY: 'test',
    ENGINE_DB: {prepare(query) { const run = (...args) => ({meta: sql.prepare(query).run(...args)}); return {run: () => run(), bind: (...args) => ({run: () => run(...args)})}; },},
    AI: {async run(model, input) {
      seen.ai++; seen.aiInput = {model, input};
      assert.equal(input.tools, undefined);
      return {response: 'I check layout, controls and both languages.'};
    }},
  };
  const fetcher = async (target, init) => {
    seen.openrouter++;
    seen.body = JSON.parse(init.body);
    return openrouter();
  };
  return {sql, env, seen, fetcher};
}
const ok = () => Response.json({usage: {cost: 0}, choices: [{message: {content: 'From OpenRouter.'}}]});

test('a working OpenRouter answer is used and Workers AI is not called', async () => {
  const f = setup(ok);
  const r = await officeChatRoute(request(payload), f.env, {}, f.fetcher);
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), {roleId: 'browser-qa', reply: 'From OpenRouter.', provider: 'openrouter-free'});
  assert.equal(f.seen.ai, 0);
  assert.deepEqual(f.seen.body.usage, {include: true}, 'asks OpenRouter to report the cost it checks');
});

test('an OpenRouter error, timeout, unverified cost or spent allowance falls back to Workers AI', async () => {
  for (const failure of [
    () => new Response('busy', {status: 503}),
    () => new Response('slow down', {status: 429}),
    () => { throw new DOMException('timed out', 'TimeoutError'); },
    () => Response.json({choices: [{message: {content: 'cost missing'}}]}),
    () => Response.json({usage: {cost: 0.002}, choices: [{message: {content: 'paid'}}]}),
  ]) {
    const f = setup(failure);
    const r = await officeChatRoute(request(payload), f.env, {}, f.fetcher);
    assert.equal(r.status, 200);
    assert.deepEqual(await r.json(), {roleId: 'browser-qa', reply: 'I check layout, controls and both languages.', provider: 'workers-ai'});
    assert.equal(f.seen.aiInput.model, '@cf/google/gemma-4-26b-a4b-it');
    assert.equal(f.seen.aiInput.input.messages[0].role, 'system');
    assert.equal(f.seen.aiInput.input.messages.at(-1).content, payload.message);
  }
  const f = setup(ok);
  f.sql.exec("INSERT INTO ai_daily_budget VALUES ('openrouter-chat',CAST(unixepoch()/86400 AS INTEGER),5,10240)");
  const r = await officeChatRoute(request(payload), f.env, {}, f.fetcher);
  assert.equal(r.status, 200);
  assert.equal(f.seen.openrouter, 0, 'the shared OpenRouter allowance is respected');
  assert.equal((await r.json()).provider, 'workers-ai');
});

test('Workers AI has its own small daily cap and nothing is invented when every route fails', async () => {
  const f = setup(() => new Response('down', {status: 502}));
  for (let i = 0; i < 10; i++) assert.equal((await officeChatRoute(request(payload), f.env, {}, f.fetcher)).status, 200);
  const r = await officeChatRoute(request(payload), f.env, {}, f.fetcher);
  assert.equal(r.status, 429);
  assert.deepEqual(await r.json(), {error: 'daily_limit'});
  assert.equal(f.seen.ai, 10);
  const shared = f.sql.prepare("SELECT requests, units FROM ai_daily_budget WHERE provider='workers-ai'").get();
  assert.equal(shared.requests, 0, 'chat takes no engine request slot');
  assert.ok(shared.units > 3000, 'but its use is visible in the shared Workers AI units');
  const spent = setup(() => new Response('rate limited', {status: 429}));
  spent.sql.exec("INSERT INTO ai_daily_budget VALUES ('workers-ai-chat',CAST(unixepoch()/86400 AS INTEGER),10,0)");
  assert.equal((await officeChatRoute(request(payload), spent.env, {}, spent.fetcher)).status, 429, 'an upstream OpenRouter limit plus a spent cap is a daily limit');
  const g = setup(() => new Response('down', {status: 502}));
  g.env.AI = {run: async () => { throw Error('4006: daily free allocation used'); }};
  const down = await officeChatRoute(request(payload), g.env, {}, g.fetcher);
  assert.equal(down.status, 503);
  assert.deepEqual(await down.json(), {error: 'model_unavailable'});
});

test('the preview Worker gets the Workers AI binding without any new secret', () => {
  const deploy = readFileSync(new URL('../.github/workflows/preview-deploy.yml', import.meta.url), 'utf8');
  assert.match(deploy, /\{type:"ai", name:"AI"\}/);
  assert.doesNotMatch(deploy, /CLOUDFLARE_WORKERS_AI_TOKEN/);
});

// Owner-approved: Cerebras and Groq join the failover, keys only from Worker secrets.
function full(responders) {
  const f = setup(responders.openrouter ?? (() => new Response('down', {status: 502})));
  f.env.CEREBRAS_API_KEY = 'cerebras-test';
  f.env.GROQ_API_KEY = 'groq-test';
  f.env.BADP_GROQ_FREE_VERIFIED = 'true';
  const calls = [];
  f.fetcher = async (target, init) => {
    const body = JSON.parse(init.body);
    const name = target.includes('cerebras') ? 'cerebras' : target.includes('groq') ? 'groq' : 'openrouter';
    calls.push(name);
    assert.equal(body.tools, undefined);
    assert.equal(body.messages.at(-1).content, payload.message);
    if (name === 'cerebras') assert.equal(init.headers.Authorization, 'Bearer cerebras-test');
    if (name === 'groq') assert.equal(init.headers.Authorization, 'Bearer groq-test');
    return (responders[name] ?? (() => new Response('down', {status: 503})))(body);
  };
  return {...f, calls};
}
const answer = text => () => Response.json({choices: [{finish_reason: 'stop', message: {content: text}}]});

test('Cerebras answers first, then Groq, then OpenRouter, then Workers AI', async () => {
  let f = full({cerebras: answer('From Cerebras.')});
  let r = await officeChatRoute(request(payload), f.env, {}, f.fetcher);
  assert.deepEqual(await r.json(), {roleId: 'browser-qa', reply: 'From Cerebras.', provider: 'cerebras'});
  assert.deepEqual(f.calls, ['cerebras']);
  f = full({groq: answer('From Groq.')});
  r = await officeChatRoute(request(payload), f.env, {}, f.fetcher);
  assert.deepEqual(await r.json(), {roleId: 'browser-qa', reply: 'From Groq.', provider: 'groq'});
  assert.deepEqual(f.calls, ['cerebras', 'groq']);
  f = full({cerebras: () => new Response('trial credit used', {status: 402}), groq: () => new Response('slow down', {status: 429}), openrouter: ok});
  r = await officeChatRoute(request(payload), f.env, {}, f.fetcher);
  assert.equal((await r.json()).provider, 'openrouter-free');
  f = full({});
  r = await officeChatRoute(request(payload), f.env, {}, f.fetcher);
  assert.equal((await r.json()).provider, 'workers-ai');
  assert.deepEqual(f.calls, ['cerebras', 'groq', 'openrouter']);
});

test('a truncated reply is not used, a long complete reply is', async () => {
  const f = full({cerebras: () => Response.json({choices: [{finish_reason: 'length', message: {content: 'cut'}}]}), groq: answer('ن'.repeat(2500))});
  const r = await officeChatRoute(request(payload), f.env, {}, f.fetcher);
  const body = await r.json();
  assert.equal(body.provider, 'groq');
  assert.equal(body.reply.length, 2500);
});

test('each new provider keeps its own small daily chat cap', async () => {
  const f = full({cerebras: answer('ok')});
  for (let i = 0; i < 30; i++) await officeChatRoute(request(payload), f.env, {}, f.fetcher);
  assert.equal(f.calls.filter(c => c === 'cerebras').length, 30);
  await officeChatRoute(request(payload), f.env, {}, f.fetcher);
  assert.equal(f.calls.filter(c => c === 'cerebras').length, 30, 'the 31st chat skips Cerebras');
  assert.equal(f.calls[30], 'groq', 'it moves on to Groq');
  assert.equal(f.sql.prepare("SELECT count(*) AS n FROM ai_daily_budget WHERE provider IN ('cerebras','groq')").get().n, 0, 'chat leaves the engine rows alone');
});

test('provider keys reach the Worker only as secrets copied from GitHub secrets', () => {
  const deploy = readFileSync(new URL('../.github/workflows/preview-deploy.yml', import.meta.url), 'utf8');
  for (const key of ['CEREBRAS_API_KEY', 'GROQ_API_KEY']) {
    assert.match(deploy, new RegExp(key + ': \\$\\{\\{ secrets\\.' + key + ' \\}\\}'));
    assert.match(deploy, new RegExp('\\{type:"secret_text", name:"' + key + '", text:env\\.' + key + '\\}'));
  }
  assert.doesNotMatch(deploy, /CLOUDFLARE_WORKERS_AI_TOKEN/);
});

test('Groq is used only with the free-plan flag; Cerebras alone is enough to chat', async () => {
  const f = full({groq: answer('From Groq.')});
  delete f.env.BADP_GROQ_FREE_VERIFIED;
  delete f.env.AI;
  const r = await officeChatRoute(request(payload), f.env, {}, f.fetcher);
  assert.equal(r.status, 503);
  assert.ok(!f.calls.includes('groq'), 'an unverified Groq key is never called');
  const only = full({cerebras: answer('Only Cerebras.')});
  delete only.env.OPENROUTER_API_KEY; delete only.env.AI; delete only.env.GROQ_API_KEY;
  assert.equal((await (await officeChatRoute(request(payload), only.env, {}, only.fetcher)).json()).reply, 'Only Cerebras.');
});

test('a long earlier reply never blocks the next turn', async () => {
  const f = full({cerebras: answer('ok')});
  const long = {...payload, history: [{role: 'user', content: 'first'}, {role: 'assistant', content: 'ن'.repeat(5000) + ' a risk-based plan'}]};
  const r = await officeChatRoute(request(long), f.env, {}, f.fetcher);
  assert.equal(r.status, 200);
});

test('office ranks using persisted health without storing messages or keys',async()=>{
  const f=setup(()=>new Response('',{status:429}));
  f.sql.exec(readFileSync('db/0024_research.sql','utf8'));
  f.env.ENGINE_DB.prepare=q=>({
    all:async()=>({results:f.sql.prepare(q).all()}),
    bind:(...params)=>({run:async()=>({meta:f.sql.prepare(q).run(...params)})})
  });
  for(let i=0;i<2;i++){
    const res=await officeChatRoute(request(payload),f.env,{},f.fetcher);
    assert.equal((await res.json()).provider,'workers-ai');
  }
  assert.equal(f.seen.openrouter,1);
  const rows=f.sql.prepare('SELECT * FROM director_routes').all();
  assert.equal(rows.length,3);
  assert.ok(!JSON.stringify(rows).includes(payload.message));
});
