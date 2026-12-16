// BADP self-wake Worker — separate from the public preview Worker.
//
// Why: GitHub cron drops/delays most scheduled runs, and workflow_run does
// not fire for runs created with GITHUB_TOKEN, so the director -> team chain
// stalls for hours. Cloudflare cron is reliable: every 10 minutes this
// Worker checks the latest director/team runs and explicitly dispatches
// whichever side has been stale for more than STALE_MINUTES (default 30).
// workflow_dispatch is exempt from GitHub's GITHUB_TOKEN trigger suppression.
//
// Secrets (Worker bindings, never logged):
//   BADP_GITHUB_APP_PRIVATE_KEY  secret_text, existing repo secret
//   BADP_GITHUB_APP_CLIENT_ID    plain_text, existing repo variable
// Optional plain_text: BADP_GITHUB_APP_INSTALLATION_ID, GITHUB_OWNER,
//   GITHUB_REPO, STALE_MINUTES.
// The installation token is scoped to this one repository with
// actions:write only. No public route is needed; fetch only answers health.

const API = 'https://api.github.com';
const WORKFLOWS = [
  {side: 'director', file: 'director-assignments.yml', inputs: {}},
  {side: 'team', file: 'free-agent-team.yml', inputs: {task: 'research-task'}},
];
const ACTIVE = new Set(['queued', 'in_progress', 'waiting', 'requested', 'pending']);

function b64url(bytes) {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// GitHub App keys are PKCS#1 ("BEGIN RSA PRIVATE KEY"); WebCrypto imports
// PKCS#8 only, so wrap the PKCS#1 DER in a PKCS#8 envelope when needed.
export function pemToPkcs8(pem) {
  // Secrets pasted through some UIs arrive with literal "\n" escapes instead
  // of real newlines; normalize before stripping the PEM armour.
  const normalized = String(pem).replace(/\\n/g, '\n');
  const label = /-----BEGIN ([^-]+)-----/.exec(normalized)?.[1]?.trim();
  const body = normalized.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const der = Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
  if (label !== 'RSA PRIVATE KEY') return der;
  const algId = [0x30, 0x0d, 0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01, 0x05, 0x00];
  const len = (n) => (n < 128 ? [n] : n < 256 ? [0x81, n] : [0x82, n >> 8, n & 0xff]);
  const octet = [0x04, ...len(der.length), ...der];
  const inner = [0x02, 0x01, 0x00, ...algId, ...octet];
  return Uint8Array.from([0x30, ...len(inner.length), ...inner]);
}

export async function createAppJwt(env, nowMs = Date.now()) {
  const key = await crypto.subtle.importKey(
    'pkcs8', pemToPkcs8(env.BADP_GITHUB_APP_PRIVATE_KEY),
    {name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256'}, false, ['sign']);
  const now = Math.floor(nowMs / 1000);
  const head = b64url(new TextEncoder().encode(JSON.stringify({alg: 'RS256', typ: 'JWT'})));
  const body = b64url(new TextEncoder().encode(
    JSON.stringify({iat: now - 60, exp: now + 540, iss: String(env.BADP_GITHUB_APP_CLIENT_ID)})));
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(`${head}.${body}`));
  return `${head}.${body}.${b64url(new Uint8Array(sig))}`;
}

async function gh(fetchImpl, token, path, init = {}) {
  const res = await fetchImpl(`${API}${path}`, {
    ...init,
    headers: {
      accept: 'application/vnd.github+json',
      // GitHub API rejects requests without a User-Agent (403); Workers
      // fetch does not add one automatically, so every cron tick failed
      // silently before reaching the dispatch decision.
      'user-agent': 'badp-self-wake',
      authorization: `Bearer ${token}`,
      'x-github-api-version': '2022-11-28',
      ...(init.body ? {'content-type': 'application/json'} : {}),
    },
  });
  return res;
}

// Pure decision: given latest runs per side, which sides to dispatch.
// A side is fresh if any run is active or was created within staleMs.
// That doubles as dedup/cooldown: a dispatch creates a fresh run, so the
// next cron tick sees it and does not dispatch again.
export function decideWake({runsBySide, nowMs, staleMs, paused}) {
  if (paused) return {dispatch: [], reason: 'paused'};
  const dispatch = [];
  for (const {side} of WORKFLOWS) {
    const runs = runsBySide[side] ?? [];
    const fresh = runs.some((r) =>
      ACTIVE.has(r.status) || nowMs - Date.parse(r.created_at) < staleMs);
    if (!fresh) dispatch.push(side);
  }
  return {dispatch, reason: dispatch.length ? 'stale' : 'fresh'};
}

export async function selfWake(env, {fetchImpl = fetch, nowMs = Date.now()} = {}) {
  const owner = env.GITHUB_OWNER || 'bmkamel';
  const repo = env.GITHUB_REPO || 'bmk-badp';
  const staleMs = (Number(env.STALE_MINUTES) || 30) * 60_000;
  const jwt = await createAppJwt(env, nowMs);

  let installationId = env.BADP_GITHUB_APP_INSTALLATION_ID;
  if (!installationId) {
    const res = await gh(fetchImpl, jwt, `/repos/${owner}/${repo}/installation`);
    if (!res.ok) throw new Error(`installation lookup failed: ${res.status}`);
    installationId = (await res.json()).id;
  }
  const tokenRes = await gh(fetchImpl, jwt, `/app/installations/${installationId}/access_tokens`, {
    method: 'POST',
    body: JSON.stringify({repositories: [repo], permissions: {actions: 'write'}}),
  });
  if (!tokenRes.ok) throw new Error(`installation token failed: ${tokenRes.status}`);
  const token = (await tokenRes.json()).token;

  // Respect the emergency pause when the variable is readable with this
  // token; a 403/404 means "not readable" and the workflows' own pause
  // guards still apply to anything dispatched.
  let paused = false;
  const varRes = await gh(fetchImpl, token, `/repos/${owner}/${repo}/actions/variables/BADP_ENGINEERING_PAUSED`);
  if (varRes.ok) paused = (await varRes.json()).value === 'true';

  const runsBySide = {};
  for (const {side, file} of WORKFLOWS) {
    const res = await gh(fetchImpl, token,
      `/repos/${owner}/${repo}/actions/workflows/${file}/runs?branch=main&per_page=5`);
    if (!res.ok) throw new Error(`runs lookup failed for ${file}: ${res.status}`);
    runsBySide[side] = (await res.json()).workflow_runs ?? [];
  }

  const {dispatch, reason} = decideWake({runsBySide, nowMs, staleMs, paused});
  const dispatched = [];
  for (const side of dispatch) {
    const {file, inputs} = WORKFLOWS.find((w) => w.side === side);
    const res = await gh(fetchImpl, token,
      `/repos/${owner}/${repo}/actions/workflows/${file}/dispatches`,
      {method: 'POST', body: JSON.stringify({ref: 'main', inputs})});
    if (!res.ok) throw new Error(`dispatch failed for ${file}: ${res.status}`);
    dispatched.push(side);
  }
  return {reason, dispatched};
}

export default {
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(selfWake(env).then(
      (r) => console.log(`self-wake: ${r.reason} dispatched=${r.dispatched.join(',') || 'none'}`),
      (e) => console.error(`self-wake failed: ${e.message}`)));
  },
  async fetch() {
    return Response.json({status: 'ok', service: 'badp-self-wake'});
  },
};
