import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {readdirSync, readFileSync} from 'node:fs';
import {taskWorkspace, taskStages} from '../preview/task-workspace.mjs';
import {engineeringRoute} from '../preview/engineering.mjs';
import {chatPage, chatScript} from '../preview/chat-page.mjs';

const sha = 'a'.repeat(40);
const verifiedEvidence = JSON.stringify({taskId: 't1', runId: '900', runUrl: 'https://github.com/bmkamel/bmk-badp/actions/runs/900',
 isolatedTests: {dashboardContainer: 'passed', localeContainer: 'not-applicable', repositorySuite: 'passed'},
 independentReview: {status: 'passed', method: 'trusted verifier'}, pullRequest: 77, mergeSha: sha,
 deployment: {status: 'verified', sourceSha: sha, healthEndpoint: 'https://badp-r1-preview.bmkamel.workers.dev/api/health'}});

test('a shipped task shows its real owner, final stage, recorded tests and the live preview', () => {
 const [view] = taskWorkspace({tasks: [{id: 't1', kind: 'dashboard-task-cards', status: 'verified', run_id: '900', pr: 77, merge_sha: sha, evidence: verifiedEvidence, requested_at: 5}]});
 assert.equal(view.owner.id, 'release-verifier');
 assert.ok(view.owner.en && view.owner.ar && view.owner.en !== view.owner.ar);
 assert.equal(view.stage.key, 'deployed');
 assert.equal(view.stage.step, taskStages.length);
 assert.equal(view.tests.state, 'passed');
 assert.deepEqual(view.tests.items.map(i => [i.name, i.result]), [['dashboardContainer', 'passed'], ['localeContainer', 'not-applicable'], ['repositorySuite', 'passed']]);
 assert.equal(view.review, 'passed');
 assert.equal(view.preview, 'https://badp-r1-preview.bmkamel.workers.dev/');
 assert.equal(view.deployment.state, 'verified');
 assert.equal(view.deployment.sha, sha);
 assert.equal(view.active, false);
});

test('missing or untrusted evidence is shown as unverified, never as passed', () => {
 const rows = [
  {id: 'r1', kind: 'k', status: 'running', run_id: '901', pr: 80, requested_at: 4},
  {id: 'q1', kind: 'k', status: 'queued', requested_at: 3},
  {id: 'b1', kind: 'k', status: 'blocked', reason: 'workflow_failure', evidence: 'https://github.com/bmkamel/bmk-badp/actions/runs/902', requested_at: 2},
  {id: 'v2', kind: 'k', status: 'verified', merge_sha: sha, evidence: JSON.stringify({isolatedTests: {a: 'passed'}, deployment: {status: 'verified', sourceSha: sha, healthEndpoint: 'https://evil.example/api/health'}}), requested_at: 1},
  {id: 'v3', kind: 'k', status: 'verified', evidence: 'not json', requested_at: 0},
 ];
 const byId = Object.fromEntries(taskWorkspace({tasks: rows}).map(v => [v.id, v]));
 assert.equal(byId.r1.stage.key, 'review');
 assert.equal(byId.r1.owner.id, 'frontend-engineer');
 assert.equal(byId.r1.tests.state, 'unverified');
 assert.equal(byId.r1.preview, null);
 assert.equal(byId.r1.active, true);
 assert.equal(byId.q1.stage.key, 'queued');
 assert.equal(byId.q1.owner.id, 'implementation-lead');
 assert.equal(byId.b1.stage.key, 'blocked');
 assert.equal(byId.b1.tests.state, 'failed');
 assert.equal(byId.b1.tests.url, 'https://github.com/bmkamel/bmk-badp/actions/runs/902');
 assert.equal(byId.v2.preview, null, 'a deployment claim on another host is not a preview');
 assert.equal(byId.v2.deployment.state, 'unverified');
 assert.equal(byId.v3.tests.state, 'unverified');
 assert.equal(byId.v3.review, 'unverified');
 assert.equal(byId.v3.deployment.state, 'unverified');
});

test('paused engineering and unscoped requests are owned by the project owner', () => {
 const views = taskWorkspace({tasks: [{id: 'q', kind: 'k', status: 'queued'}], intake: [{id: 'i', command: 'x', status: 'needs_scope'}], paused: true});
 assert.ok(views.every(v => v.owner.id === 'you'));
 assert.equal(views.find(v => v.id === 'i').stage.key, 'request');
});

test('the task monitor API returns the workspace view for every record', async () => {
 const db = new DatabaseSync(':memory:');
 try {
  db.function('unixepoch', () => 100);
  for (const n of readdirSync(new URL('../db/', import.meta.url)).filter(n => /^00(1[0-7]|19)_.+\.sql$/.test(n)).sort())
   db.exec(readFileSync(new URL(`../db/${n}`, import.meta.url), 'utf8'));
  const adapter = {prepare: sql => ({first: () => db.prepare(sql).get() ?? null, all: () => ({results: db.prepare(sql).all()}),
   bind: (...p) => ({first: () => db.prepare(sql).get(...p) ?? null, all: () => ({results: db.prepare(sql).all(...p)}), run: () => ({meta: db.prepare(sql).run(...p)})})})};
  db.prepare("INSERT INTO engineering_queue(id,owner,kind,status,run_id,pr,merge_sha,evidence) VALUES ('t1','owner','dashboard-theme','verified','900',77,?,?)").run(sha, verifiedEvidence);
  const response = await engineeringRoute(new Request('https://badp.test/api/engineering'), {ENGINE_DB: adapter, GITHUB_ALLOWED_ID: 'owner'}, {});
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.workspace.length, body.tasks.length + body.intake.length);
  const view = body.workspace.find(v => v.id === 't1');
  assert.equal(view.owner.id, 'release-verifier');
  assert.equal(view.preview, 'https://badp-r1-preview.bmkamel.workers.dev/');
 } finally { db.close(); }
});

test('task cards label owner, stage, tests and preview in Arabic and English', () => {
 for (const [lang, words] of [['en', ['Owner', 'Stage', 'Tests', 'Preview', 'Unverified', 'Active tasks']], ['ar', ['المسؤول', 'المرحلة', 'الاختبارات', 'المعاينة', 'غير متحقق', 'المهام النشطة']]]) {
  const page = chatPage(lang, 'dark');
  for (const w of words) assert.ok(page.includes(w) || chatScript.includes(w), `${lang}: ${w}`);
 }
 assert.match(chatScript, /task-facts/);
 assert.match(chatScript, /viewOf\(task\)/);
 assert.match(chatPage('en', 'dark'), /data-state="active"/);
});

test('review fixes: retries, inspected requests, older releases, unknown results and shared ids', () => {
 const older = {id: 'old', kind: 'k', status: 'verified', merge_sha: sha, evidence: verifiedEvidence, requested_at: 1};
 const newer = {...older, id: 'new', requested_at: 2};
 const views = taskWorkspace({tasks: [older, newer,
  {id: 'retry', kind: 'k', status: 'running', reason: 'workflow_failure', evidence: 'https://github.com/bmkamel/bmk-badp/actions/runs/7', requested_at: 0},
  {id: 'skip', kind: 'k', status: 'verified', evidence: JSON.stringify({isolatedTests: {suite: 'skipped'}}), requested_at: 0},
  {id: 'same', kind: 'k', status: 'verified', merge_sha: sha, evidence: verifiedEvidence, requested_at: 3}],
  intake: [{id: 'done', command: 'x', status: 'inspected'}, {id: 'same', command: 'y', status: 'needs_scope'}]});
 const pick = (id, source = 'task') => views.find(v => v.id === id && v.source === source);
 assert.equal(pick('retry').tests.state, 'unverified', 'a retry in progress is not shown as failed');
 assert.equal(pick('done', 'intake').stage.key, 'inspected');
 assert.equal(pick('done', 'intake').stage.step, null);
 assert.equal(pick('same').preview, 'https://badp-r1-preview.bmkamel.workers.dev/');
 assert.equal(pick('new').preview, null, 'only the newest verified release links to the live host');
 assert.equal(pick('new').deployment.state, 'verified');
 assert.equal(pick('skip').tests.state, 'unverified');
 assert.equal(pick('same', 'intake').stage.key, 'request');
});
