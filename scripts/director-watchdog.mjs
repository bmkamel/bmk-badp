// Resilient watchdog for the autonomous director loop.
//
// Runs on its own frequent cron. It reads the loop's recent signals — the last
// director run's state, how long ago it ran, in-flight board work, and the
// engineering pause flag — and asks the pure watchdogDecision whether to
// relaunch. If the self-dispatch chain or the 30-minute safety-net cron has
// broken (a failed run, a dropped schedule, an early exit), it re-ignites the
// loop by dispatching BADP Director Assignments, exactly as the release job
// does. It never relaunches inside the cooldown, so it cannot burn free quota.
//
// The watchdog is itself self-healing: every external call is bounded and
// retried, and any unexpected error is logged and swallowed with a clean exit,
// so a bad watchdog run never stalls the board — the next cron tries again.

import {writeFileSync} from 'node:fs';
import {watchdogDecision} from '../src/director-watchdog.mjs';

const repository = 'bmkamel/bmk-badp';
const account = 'bae249433042911808956a8d6f145ba2';
const database = 'c52bcd53-f510-4340-9a96-30eef4127345';
const dryRun = process.argv.includes('--dry-run');
const summary = line => {
  console.log(line);
  if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, line + '\n', {flag: 'a'});
};
const delay = ms => new Promise(r => setTimeout(r, ms));

const transient = e => {
  const m = String(e?.message ?? e);
  return e?.name === 'TimeoutError' || e?.name === 'AbortError' ||
    /^http_(?:429|5\d\d)$/.test(m) || /fetch failed|network|ECONNRESET|ETIMEDOUT|EAI_AGAIN|terminated/i.test(m);
};
async function withRetry(fn, label, tries = 3) {
  let last;
  for (let i = 0; i < tries; i++) {
    if (i) await delay(500 * 2 ** (i - 1));
    try { return await fn(); } catch (e) { if (!transient(e)) throw e; last = e; }
  }
  throw Error('transient_' + label + '_' + String(last?.name ?? last?.message ?? last).slice(0, 60));
}
const api = (endpoint, method = 'GET', body) => withRetry(async () => {
  const r = await fetch('https://api.github.com/repos/' + repository + endpoint, {
    method, redirect: 'error', signal: AbortSignal.timeout(15000),
    headers: {Authorization: 'Bearer ' + process.env.GH_TOKEN, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json'},
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!r.ok) throw Error('http_' + r.status);
  return r.status === 204 ? null : r.json();
}, 'github');
const query = (sql, ...params) => withRetry(async () => {
  const r = await fetch('https://api.cloudflare.com/client/v4/accounts/' + account + '/d1/database/' + database + '/query', {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000),
    headers: {Authorization: 'Bearer ' + process.env.CF_TOKEN, 'Content-Type': 'application/json'},
    body: JSON.stringify({sql, params}),
  });
  if (!r.ok) throw Error('http_' + r.status);
  const data = await r.json();
  if (!(data.success && data.result[0]?.success)) throw Error('d1_query_failed');
  return data.result[0].results;
}, 'd1');

async function main() {
  // Most recent director run: Actions reports status (queued/in_progress/
  // completed); map a completed run to its conclusion.
  const runs = await api('/actions/workflows/director-assignments.yml/runs?per_page=1');
  const latest = runs?.workflow_runs?.[0] ?? null;
  const lastRun = latest ? {
    status: latest.status === 'completed' ? (latest.conclusion ?? null) : latest.status,
    at: Math.floor(Date.parse(latest.updated_at ?? latest.created_at) / 1000),
  } : null;

  const [{now} = {}] = await query('SELECT unixepoch() AS now');
  const [{n: inFlight} = {n: 0}] = await query(
    "SELECT count(*) AS n FROM director_assignments WHERE status NOT IN ('deployed','blocked') AND created_at > unixepoch()-3600");
  const paused = process.env.BADP_ENGINEERING_PAUSED === 'true' ||
    Number((await query('SELECT paused FROM engineering_control WHERE id=1'))[0]?.paused) === 1;

  const decision = watchdogDecision({now: Number(now), lastRun, inFlight: Number(inFlight), paused});
  summary('Watchdog: lastRun=' + JSON.stringify(lastRun) + ' inFlight=' + inFlight + ' paused=' + paused +
    ' -> relaunch=' + decision.relaunch + ' (' + decision.reason + ')');

  if (decision.relaunch && !dryRun) {
    await api('/actions/workflows/director-assignments.yml/dispatches', 'POST', {ref: 'main'});
    summary('Watchdog: relaunched the director loop (' + decision.reason + ').');
  }
}

main().catch(error => {
  // Never fail the watchdog run: log and exit clean so the next cron retries.
  summary('Watchdog: skipped this tick (' + String(error?.message ?? error).slice(0, 160) + ').');
  process.exit(0);
});
