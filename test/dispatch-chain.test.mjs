import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {teamDispatchDecision, selfWakeDecision} from '../src/dispatch-chain.mjs';

const now = 1_000_000;

test('director dispatches team when idle, never when paused/active/recent', () => {
  assert.deepEqual(teamDispatchDecision({now, recentTeamRuns: []}),
    {dispatch: true, reason: 'no_prior_team_run'});
  assert.equal(teamDispatchDecision({now, recentTeamRuns: [{status: 'completed', at: now - 3600}]}).dispatch, true);
  assert.deepEqual(teamDispatchDecision({now, paused: true, recentTeamRuns: []}),
    {dispatch: false, reason: 'engineering_paused'});
  assert.equal(teamDispatchDecision({now, recentTeamRuns: [{status: 'in_progress', at: now - 7200}]}).reason,
    'team_run_active');
  assert.equal(teamDispatchDecision({now, recentTeamRuns: [{status: 'queued', at: now - 7200}]}).reason,
    'team_run_active');
  assert.equal(teamDispatchDecision({now, recentTeamRuns: [{status: 'completed', at: now - 600}]}).reason,
    'within_cooldown');
  assert.equal(teamDispatchDecision({now: 0}).dispatch, false);
});

test('self-wake dispatches only the stale side, respecting pause', () => {
  const fresh = {status: 'completed', at: now - 600};
  const stale = {status: 'completed', at: now - 3600};
  const active = {status: 'in_progress', at: now - 7200};
  assert.deepEqual(selfWakeDecision({now, lastDirectorRun: fresh, lastTeamRun: fresh}),
    {dispatchDirector: false, dispatchTeam: false, reason: 'both_active_or_recent'});
  assert.equal(selfWakeDecision({now, lastDirectorRun: stale, lastTeamRun: fresh}).reason, 'director_stale');
  assert.equal(selfWakeDecision({now, lastDirectorRun: fresh, lastTeamRun: stale}).reason, 'team_stale');
  assert.equal(selfWakeDecision({now, lastDirectorRun: null, lastTeamRun: null}).reason, 'both_stale');
  assert.equal(selfWakeDecision({now, lastDirectorRun: active, lastTeamRun: active}).reason,
    'both_active_or_recent');
  assert.equal(selfWakeDecision({now, paused: true, lastDirectorRun: stale, lastTeamRun: stale}).reason,
    'engineering_paused');
});

test('dispatch scripts use explicit workflow_dispatch with research-task', () => {
  const team = readFileSync(new URL('../scripts/dispatch-team.mjs', import.meta.url), 'utf8');
  assert.match(team, /free-agent-team\.yml\/dispatches/);
  assert.match(team, /task: 'research-task'/);
  assert.match(team, /BADP_ENGINEERING_PAUSED/);
  const wake = readFileSync(new URL('../scripts/self-wake.mjs', import.meta.url), 'utf8');
  assert.match(wake, /director-assignments\.yml\/dispatches/);
  assert.match(wake, /free-agent-team\.yml\/dispatches/);
});

test('dispatch-team is a top-level job with least-privilege permissions', () => {
  const workflow = readFileSync(new URL('../.github/workflows/director-assignments.yml', import.meta.url), 'utf8');
  const start = workflow.indexOf('\n  dispatch-team:\n');
  assert.ok(start > 0, 'dispatch-team job at 2-space indent under jobs:');
  const rest = workflow.slice(start + 1);
  const next = rest.slice(3).search(/\n  [a-z-]+:\n/);
  const job = next < 0 ? rest : rest.slice(0, next + 3);
  assert.match(job, /\n    needs: assign\n/);
  assert.match(job, /\n    permissions:\n      contents: read\n      actions: write\n/);
  assert.ok(!/secrets\./.test(job), 'dispatch-team gets no secrets');
  assert.match(job, /run: node scripts\/dispatch-team\.mjs/);
});
