// Autonomous cycle health monitor (2026-12-19 night).
// Sustained production fails silently when scheduler ticks are dropped or
// cycles publish zero repeatedly. This pure assessor turns timestamps into
// one decision: none / dispatch_team / repair / escalate_owner. It never
// dispatches itself; the self-wake worker / director act on the verdict.
const MIN = 60000;
const ageMin = (now, at) => {
  const t = typeof at === 'number' ? at : Date.parse(at ?? '');
  return Number.isFinite(t) ? Math.max(0, (now - t) / MIN) : null;
};
export const CYCLE_HEALTH_LABELS = Object.freeze({
  healthy: Object.freeze({ en: 'Autonomous cycles healthy', ar: 'الدورات الذاتية سليمة' }),
  paused: Object.freeze({ en: 'Engineering paused by owner', ar: 'الهندسة موقوفة بأمر المالك' }),
  stale_scheduler: Object.freeze({ en: 'Scheduler stale: no recent team run', ar: 'الجدولة متوقفة: لا دورة فريق حديثة' }),
  stalled_production: Object.freeze({ en: 'Cycles run but publish zero repeatedly', ar: 'الدورات تعمل لكن النشر صفر متكرراً' }),
  escalate_owner: Object.freeze({ en: 'No bot publication for over a day: owner decision needed', ar: 'لا نشر بوت منذ أكثر من يوم: يلزم قرار المالك' }),
});
export function assessCycleHealth(input = {}) {
  const now = Number.isFinite(input.now) ? input.now : Date.now();
  const runAge = ageMin(now, input.lastRunAt);
  const pubAge = ageMin(now, input.lastBotPublicationAt);
  const zero = Number.isInteger(input.consecutiveZeroPublish) ? input.consecutiveZeroPublish : 0;
  const staleAfterMin = Number.isFinite(input.staleAfterMin) ? input.staleAfterMin : 35;
  let verdict, action;
  if (input.paused === true) { verdict = 'paused'; action = 'none'; }
  else if (pubAge !== null && pubAge > 26 * 60) { verdict = 'escalate_owner'; action = 'escalate_owner'; }
  else if (runAge === null || runAge > staleAfterMin) { verdict = 'stale_scheduler'; action = 'dispatch_team'; }
  else if (zero >= 3) { verdict = 'stalled_production'; action = 'repair'; }
  else { verdict = 'healthy'; action = 'none'; }
  return Object.freeze({
    verdict, action,
    label: CYCLE_HEALTH_LABELS[verdict],
    runAgeMin: runAge === null ? null : Math.round(runAge),
    publicationAgeMin: pubAge === null ? null : Math.round(pubAge),
    consecutiveZeroPublish: zero,
    // Unknown timestamps stay unverified, never reported as zero/fresh.
    evidence: pubAge === null ? 'publication_time_unverified' : 'timestamps_verified',
  });
}
// Hatchet (MIT) durable-workflow adapter: gated until a self-hosted
// Postgres-backed instance exists; replaces dropped GitHub cron ticks with
// durable retries when adopted. Job spec only, no hosted cloud.
export function hatchetJob({ name, lane, retries = 3 } = {}) {
  if (!/^[a-z0-9-]{3,48}$/.test(name ?? '') || !lane) return { ok: false, errors: ['bad_job'] };
  return { ok: true, licence: 'MIT', gated: 'self_host_postgres_required',
    workflow: { name, on: { cron: '*/30 * * * *' },
      steps: [{ name: 'team-cycle', run: 'badp-team-cycle', retries: Math.min(5, Math.max(0, retries)),
                timeout: '25m', input: { lane } }] },
    note: 'durable retries survive scheduler drops; hosted cloud refused' };
}
// GitHub MCP Server (MIT, official): read-only toolset allowlist for agent
// research; writes stay on the BADP App publish path, never MCP.
export function githubMcpConfig({ version } = {}) {
  if (!version || /latest/i.test(version)) return { ok: false, errors: ['unpinned_version'] };
  return { ok: true, licence: 'MIT', command: 'docker',
    args: ['run', '-i', '--rm', '-e', 'GITHUB_PERSONAL_ACCESS_TOKEN',
           `ghcr.io/github/github-mcp-server:${version}`, '--read-only',
           '--toolsets=repos,issues,pull_requests,actions'],
    writeTools: false, lockdownPublicContent: true, outputTrust: 'untrusted' };
}
