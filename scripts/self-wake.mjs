// Self-wake: re-ignite the loop from outside GitHub cron.
//
// Intended caller: a dedicated, minimal Cloudflare Worker with a cron
// trigger (every 10 minutes) that mints a BADP App installation token
// scoped to actions:write on this repository only and invokes this logic
// (or the same two dispatches directly). It must NOT live in the public
// preview Worker: that Worker must never hold the GitHub App private key.
//
// This script is the runnable form for any external scheduler with
// GH_TOKEN set to such a scoped token. It checks the latest director and
// team runs and dispatches whichever side has been stale > 30 minutes,
// respecting the pause flag. Dedup: an active or recent run on a side
// suppresses dispatch on that side; workflow concurrency groups collapse
// any race into one queued run.
import {selfWakeDecision} from '../src/dispatch-chain.mjs';

const repository = 'bmkamel/bmk-badp';
const api = async (endpoint, method = 'GET', body) => {
  const r = await fetch('https://api.github.com/repos/' + repository + endpoint, {
    method, redirect: 'error', signal: AbortSignal.timeout(15000),
    headers: {Authorization: 'Bearer ' + process.env.GH_TOKEN, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json'},
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!r.ok) throw Error('http_' + r.status);
  return r.status === 204 ? null : r.json();
};
const latest = async workflow => {
  const runs = await api('/actions/workflows/' + workflow + '/runs?per_page=1');
  const r = runs?.workflow_runs?.[0];
  return r ? {status: r.status, at: Math.floor(Date.parse(r.created_at) / 1000)} : null;
};

const decision = selfWakeDecision({
  now: Math.floor(Date.now() / 1000),
  paused: process.env.BADP_ENGINEERING_PAUSED === 'true',
  lastDirectorRun: await latest('director-assignments.yml'),
  lastTeamRun: await latest('free-agent-team.yml'),
});
console.log('Self-wake: ' + JSON.stringify(decision));
if (decision.dispatchDirector)
  await api('/actions/workflows/director-assignments.yml/dispatches', 'POST', {ref: 'main'});
if (decision.dispatchTeam)
  await api('/actions/workflows/free-agent-team.yml/dispatches', 'POST',
    {ref: 'main', inputs: {task: 'research-task'}});
