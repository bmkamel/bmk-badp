import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {teamRunAdmission, TEAM_CONCURRENCY_GROUP} from '../src/dispatch-chain.mjs';
import {capacityCeiling} from '../src/free-model-budget.mjs';

const at = 1_000_000;

test('later overlapping team run stands down, earliest wins', () => {
  const runs = [
    {id: 114, status: 'in_progress', at},
    {id: 115, status: 'in_progress', at: at + 30},
  ];
  assert.deepEqual(teamRunAdmission({runId: 115, recentTeamRuns: runs}),
    {admit: false, reason: 'duplicate_team_run', winnerRunId: 114});
  assert.equal(teamRunAdmission({runId: 114, recentTeamRuns: runs}).admit, true);
});

test('same-second overlap breaks tie by lower run id deterministically', () => {
  const runs = [
    {id: 200, status: 'queued', at},
    {id: 201, status: 'in_progress', at},
  ];
  assert.equal(teamRunAdmission({runId: 201, recentTeamRuns: runs}).admit, false);
  assert.equal(teamRunAdmission({runId: 200, recentTeamRuns: runs}).admit, true);
});

test('completed earlier runs never block; unknown self listing is conservative', () => {
  assert.equal(teamRunAdmission({
    runId: 300,
    recentTeamRuns: [
      {id: 299, status: 'completed', at: at - 600},
      {id: 300, status: 'in_progress', at},
    ],
  }).admit, true);
  // Self not yet listed by the API while another run is active: stand down
  // rather than risk a second capacity-spending run.
  assert.equal(teamRunAdmission({
    runId: 301,
    recentTeamRuns: [{id: 300, status: 'in_progress', at}],
  }).admit, false);
  assert.equal(teamRunAdmission({runId: 0, recentTeamRuns: []}).admit, true);
});

test('team concurrency group is global, never keyed by event', () => {
  assert.equal(TEAM_CONCURRENCY_GROUP, 'badp-free-agent-team');
  assert.ok(!TEAM_CONCURRENCY_GROUP.includes('event'));
  const patch = readFileSync(
    new URL('../.github/workflows/free-agent-team.yml', import.meta.url), 'utf8');
  assert.match(patch, /group: badp-free-agent-team\n/);
  assert.ok(!/group: badp-free-agent-team-\$\{\{/.test(patch),
    'concurrency group must not be split by github.event_name');
  assert.match(patch, /team-run-guard\.mjs/);
});

test('critical review reserve survives propose/standard pacing all day', () => {
  for (const hour of [0, 6, 12, 18, 23]) {
    const t = Date.UTC(2026, 11, 17, hour);
    assert.equal(capacityCeiling('critical', t), 1);
    assert.ok(capacityCeiling('propose', t) <= 0.3, 'propose capped at hour ' + hour);
    assert.ok(capacityCeiling('standard', t) <= 0.45, 'standard capped at hour ' + hour);
    assert.ok(capacityCeiling('propose', t) < capacityCeiling('critical', t));
  }
});
