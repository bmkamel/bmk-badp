# BADP self-wake Worker

Separate minimal Cloudflare Worker (`badp-self-wake`, code in
`self-wake/worker.mjs`, not part of the public preview Worker). It exists
because GitHub cron drops/delays most scheduled runs and `workflow_run`
does not fire for runs created with `GITHUB_TOKEN`, which stalls the
director → team chain for hours.

## Behaviour

- Cloudflare cron `*/10 * * * *` (every 10 minutes).
- Mints a GitHub App JWT, exchanges it for an installation token scoped to
  this repository with `actions: write` only.
- Reads `BADP_ENGINEERING_PAUSED` when readable; if `true`, dispatches
  nothing. (The dispatched workflows keep their own pause guards either
  way.)
- Checks the latest `director-assignments.yml` and `free-agent-team.yml`
  runs on `main`. A side with no active run and no run created in the last
  30 minutes is dispatched explicitly (`workflow_dispatch`, team with
  `task=research-task`). A fresh/active run suppresses re-dispatch, which
  is the dedup/cooldown.
- No public route is required; `fetch` only answers a health JSON.

## Required secrets/bindings (all already exist)

| Binding | Type | Source |
| --- | --- | --- |
| `BADP_GITHUB_APP_PRIVATE_KEY` | secret_text | existing repo secret |
| `BADP_GITHUB_APP_CLIENT_ID` | plain_text | existing repo variable |
| `GITHUB_OWNER` / `GITHUB_REPO` | plain_text | `bmkamel` / `bmk-badp` |
| `STALE_MINUTES` | plain_text | `30` |

Deploy uses the existing `CLOUDFLARE_API_TOKEN` repo secret. No new
secrets, no payment method, free-tier cron.

## Deploy

Apply `docs/self-wake-deploy-workflow.patch` (adds
`.github/workflows/self-wake-deploy.yml`; workflow files need the BADP App
/ owner route, Muse's GitHub App lacks Workflows permission), merge, then
the workflow uploads the Worker and sets the cron schedule on pushes to
`self-wake/**` and on manual dispatch.
