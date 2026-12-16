// Director -> Free Agent Team explicit dispatch.
//
// Run as its own director-workflow job (contents: read for checkout +
// actions: write, no provider keys, no contents write) after the assign job succeeds. It dispatches the
// team with task=research-task unless paused, a team run is already
// queued/running, or one started inside the cooldown. It runs regardless of
// the director's hourly release window: the pacing cap limits director
// releases, never lane candidate production.
//
// Never fails the director run: a failed dispatch is logged and the
// schedule/watchdog/self-wake remain as backstops.
import {appendFileSync} from 'node:fs';
import {teamDispatchDecision} from '../src/dispatch-chain.mjs';

const repository = 'bmkamel/bmk-badp';
const summary = line => {
  console.log(line);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, line + '\n');
};
const api = async (endpoint, method = 'GET', body) => {
  const r = await fetch('https://api.github.com/repos/' + repository + endpoint, {
    method, redirect: 'error', signal: AbortSignal.timeout(15000),
    headers: {Authorization: 'Bearer ' + process.env.GH_TOKEN, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json'},
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!r.ok) throw Error('http_' + r.status);
  return r.status === 204 ? null : r.json();
};

try {
  const runs = await api('/actions/workflows/free-agent-team.yml/runs?per_page=5');
  const recentTeamRuns = (runs?.workflow_runs ?? []).map(r => ({
    status: r.status,
    at: Math.floor(Date.parse(r.created_at) / 1000),
  }));
  const decision = teamDispatchDecision({
    now: Math.floor(Date.now() / 1000),
    paused: process.env.BADP_ENGINEERING_PAUSED === 'true',
    recentTeamRuns,
  });
  if (!decision.dispatch) {
    summary('Dispatch team: skipped (' + decision.reason + ').');
  } else {
    await api('/actions/workflows/free-agent-team.yml/dispatches', 'POST',
      {ref: 'main', inputs: {task: 'research-task'}});
    summary('Dispatch team: Free Agent Team research-task dispatched (' + decision.reason + ').');
  }
} catch (error) {
  summary('Dispatch team: not dispatched (' + String(error?.message ?? error).slice(0, 120) +
    '); schedule/watchdog/self-wake remain as backstops.');
}
