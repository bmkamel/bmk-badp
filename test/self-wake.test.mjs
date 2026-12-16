import assert from 'node:assert/strict';
import {generateKeyPairSync, verify} from 'node:crypto';
import test from 'node:test';
import {createAppJwt, decideWake, selfWake} from '../self-wake/worker.mjs';

const NOW = Date.parse('2026-12-16T10:00:00Z');
const ago = (min) => new Date(NOW - min * 60_000).toISOString();
const run = (min, status = 'completed') => ({created_at: ago(min), status});

test('decideWake dispatches only stale sides, respects pause and active runs', () => {
  const staleMs = 30 * 60_000;
  assert.deepEqual(decideWake({nowMs: NOW, staleMs, paused: false,
    runsBySide: {director: [run(5)], team: [run(90)]}}).dispatch, ['team']);
  assert.deepEqual(decideWake({nowMs: NOW, staleMs, paused: false,
    runsBySide: {director: [run(90)], team: [run(90)]}}).dispatch, ['director', 'team']);
  // Active run is fresh even if created long ago (dedup/cooldown).
  assert.deepEqual(decideWake({nowMs: NOW, staleMs, paused: false,
    runsBySide: {director: [run(120, 'in_progress')], team: [run(1, 'queued')]}}).dispatch, []);
  assert.deepEqual(decideWake({nowMs: NOW, staleMs, paused: true,
    runsBySide: {director: [], team: []}}), {dispatch: [], reason: 'paused'});
});

const {privateKey, publicKey} = generateKeyPairSync('rsa', {modulusLength: 2048});
const pkcs1Pem = privateKey.export({type: 'pkcs1', format: 'pem'});

test('createAppJwt signs RS256 with a PKCS#1 GitHub App key', async () => {
  const jwt = await createAppJwt(
    {BADP_GITHUB_APP_PRIVATE_KEY: pkcs1Pem, BADP_GITHUB_APP_CLIENT_ID: '6185463'}, NOW);
  const [head, body, sig] = jwt.split('.');
  const claims = JSON.parse(Buffer.from(body, 'base64url'));
  assert.equal(claims.iss, '6185463');
  assert.ok(verify('RSA-SHA256', Buffer.from(`${head}.${body}`), publicKey,
    Buffer.from(sig, 'base64url')));
});

function mockGitHub({paused = 'false', directorRuns, teamRuns}) {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    calls.push({url, method: init.method ?? 'GET', body: init.body, headers: init.headers});
    if (url.endsWith('/installation')) return Response.json({id: 42});
    if (url.includes('/access_tokens')) return Response.json({token: 'scoped-token'});
    if (url.includes('/actions/variables/')) return Response.json({value: paused});
    if (url.includes('director-assignments.yml/runs')) return Response.json({workflow_runs: directorRuns});
    if (url.includes('free-agent-team.yml/runs')) return Response.json({workflow_runs: teamRuns});
    if (url.endsWith('/dispatches')) return new Response(null, {status: 204});
    throw new Error(`unexpected ${url}`);
  };
  return {calls, fetchImpl};
}

const env = {BADP_GITHUB_APP_PRIVATE_KEY: pkcs1Pem, BADP_GITHUB_APP_CLIENT_ID: '6185463'};

test('selfWake dispatches the stale team with research-task, scoped token', async () => {
  const {calls, fetchImpl} = mockGitHub({directorRuns: [run(5)], teamRuns: [run(180)]});
  const result = await selfWake(env, {fetchImpl, nowMs: NOW});
  assert.deepEqual(result, {reason: 'stale', dispatched: ['team']});
  const tokenCall = calls.find((c) => c.url.includes('/access_tokens'));
  assert.deepEqual(JSON.parse(tokenCall.body),
    {repositories: ['bmk-badp'], permissions: {actions: 'write'}});
  const dispatch = calls.find((c) => c.url.endsWith('/dispatches'));
  assert.match(dispatch.url, /free-agent-team\.yml\/dispatches$/);
  assert.deepEqual(JSON.parse(dispatch.body), {ref: 'main', inputs: {task: 'research-task'}});
});

test('selfWake does nothing when paused or both sides fresh', async () => {
  for (const opts of [
    {paused: 'true', directorRuns: [], teamRuns: []},
    {directorRuns: [run(2)], teamRuns: [run(2)]},
  ]) {
    const {calls, fetchImpl} = mockGitHub(opts);
    const result = await selfWake(env, {fetchImpl, nowMs: NOW});
    assert.deepEqual(result.dispatched, []);
    assert.ok(!calls.some((c) => c.url.endsWith('/dispatches')));
  }
});

test('selfWake sends a User-Agent on every GitHub API call', async () => {
  // GitHub API 403s requests without a User-Agent and Workers fetch adds
  // none; without this header every cron tick failed silently.
  const {calls, fetchImpl} = mockGitHub({directorRuns: [run(90)], teamRuns: [run(90)]});
  const result = await selfWake(env, {fetchImpl, nowMs: NOW});
  assert.deepEqual(result.dispatched, ['director', 'team']);
  assert.ok(calls.length > 0);
  for (const c of calls) assert.equal(c.headers['user-agent'], 'badp-self-wake', c.url);
});

test('createAppJwt accepts a private key with literal \\n escapes', async () => {
  const escaped = pkcs1Pem.replace(/\n/g, '\\n');
  const jwt = await createAppJwt(
    {BADP_GITHUB_APP_PRIVATE_KEY: escaped, BADP_GITHUB_APP_CLIENT_ID: '6185463'}, NOW);
  const [head, body, sig] = jwt.split('.');
  assert.ok(verify('RSA-SHA256', Buffer.from(`${head}.${body}`), publicKey,
    Buffer.from(sig, 'base64url')));
});
