// Single-team-run admission guard, first job of the Free Agent Team
// workflow (see docs/single-team-run-workflow.patch).
//
// Exactly one active team run may spend free model capacity per director
// cycle. If an earlier team run is still queued/running, this run stands
// down: it writes admit=false and the research lanes never start, so a
// duplicate trigger (explicit dispatch + schedule/self-wake overlap)
// cannot burn the critical implement/review reserve before publish.
//
// Least privilege: actions: read only, no provider keys, no writes.
// Fail-open on API errors: the global workflow concurrency group is the
// primary dedup; a GitHub API outage must not stall the loop entirely.
import {appendFileSync} from 'node:fs';
import {teamRunAdmission} from '../src/dispatch-chain.mjs';
import {lanePlan} from '../src/radical-publish.mjs';

const repository = 'bmkamel/bmk-badp';
const runId = Number(process.env.GITHUB_RUN_ID);
const out = (admit, reason) => {
  console.log('Team run guard: admit=' + admit + ' (' + reason + ').');
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY,
      'Team run guard: admit=' + admit + ' (' + reason + ').\n');
  }
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT, 'admit=' + admit + '\nreason=' + reason + '\nlanes=' + JSON.stringify(lanePlan(Number(process.env.BADP_SPENT_RATIO) || 0).lanes) + '\n');
  }
};

try {
  const r = await fetch(
    'https://api.github.com/repos/' + repository +
      '/actions/workflows/free-agent-team.yml/runs?per_page=10',
    {
      redirect: 'error', signal: AbortSignal.timeout(15000),
      headers: {
        Authorization: 'Bearer ' + process.env.GH_TOKEN,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'badp-team-run-guard',
      },
    });
  if (!r.ok) throw Error('http_' + r.status);
  const data = await r.json();
  const recentTeamRuns = (data?.workflow_runs ?? []).map(run => ({
    id: run.id,
    status: run.status,
    at: Math.floor(Date.parse(run.created_at) / 1000),
  }));
  const decision = teamRunAdmission({runId, recentTeamRuns});
  out(decision.admit, decision.reason +
    (decision.winnerRunId ? ':winner=' + decision.winnerRunId : ''));
} catch (error) {
  out(true, 'guard_unavailable:' + String(error?.message ?? error).slice(0, 80));
}
