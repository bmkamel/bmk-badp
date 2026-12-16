# New-project factory

Goal: from an owner goal, BADP plans, scaffolds, builds, previews and
acceptance-tests a **new** project on a free stack — without Lovable or any
metered builder, and without weakening BADP governance.

## What exists in this change (implemented + tested)

| Piece | File |
|---|---|
| Owner goal → deterministic spec/plan (features EN/AR, milestones, locked-test tasks, risks) | `src/project-factory/spec.mjs` |
| Scaffold templates: Worker backend, static frontend, D1 migration, GitHub-OAuth-ready auth (disabled until owner provisions), `wrangler.toml`, CI + gated preview workflows, acceptance test, spec doc | `src/project-factory/scaffold.mjs` |
| Governance gates: quorum 2 (implementer/verifier excluded), protected paths, locked-test SHA-256 digest, free-route allowlist, repo-creation gate | `src/project-factory/governance.mjs` |
| Iterative build loop state machine + lane contracts + preview deploy plan | `src/project-factory/loop.mjs` |
| Acceptance harness (scaffold checks + live preview `/health`, injected fetch) | `src/project-factory/acceptance.mjs` |
| One-call dry-run plan | `src/project-factory/index.mjs` (`planProject`) |
| CLI (dry-run default; `--write` writes scaffold locally; never network/repo) | `scripts/project-factory.mjs` |
| Tests | `test/project-factory.test.mjs` |

```sh
node scripts/project-factory.mjs --name "Shop Tracker" \
  --goal "Track inventory for a small shop with login, search and a dashboard"
node scripts/project-factory.mjs --name "Shop Tracker" --goal "..." --write --out ./shop-tracker
cd shop-tracker && npm test   # generated acceptance tests, zero dependencies
```

Free stack for generated projects: Cloudflare Workers + D1 + static assets +
GitHub Actions, zero npm dependencies, no paid fallback ever. Quota
exhaustion defers work; it never bills.

## How it wires into existing lanes/director (minimal, not yet live)

1. Director (or owner) supplies a goal → `planProject()` returns spec,
   scaffold, and `laneContracts(spec)`: one contract per feature in the shape
   lanes already claim (role, verifier role, locked test path red-on-base,
   scope, free-route policy). Owner-decision tasks (e.g. payments) are
   emitted blocked, never silently built.
2. Lanes implement against the digest-locked acceptance tests; independence
   and quorum rules are unchanged (`evaluatePublishGate` mirrors them).
3. `advanceLoop()` consumes lane/CI/preview events: bounded retries (3 per
   failure kind / 12 iterations) then owner escalation with evidence, quota
   deferral, emergency pause honored at every transition.
4. Preview deploy runs in the generated repo's Actions
   (`.github/workflows/preview.yml`), skipping cleanly until the owner adds
   Cloudflare secrets. Acceptance = `checkPreview()` against the preview URL
   plus the generated test suite.
5. Publication/merge stays with the existing trusted publish stage. The
   factory never dispatches, merges, or deploys by itself.

**Not wired yet (deliberate):** no workflow changes in this PR (workflow
files are protected and the Muse GitHub App lacks Workflows permission), no
director hook, no D1 state for factory projects. Those are follow-ups after
this core is reviewed — see gaps below.

## Permissions the owner must grant (exact, least-privilege)

Repo creation is **dry-run by default** and blocked until all gates pass
(`evaluateRepoCreation`): recorded owner approval, pause off, allowlisted
owner, private-by-default visibility, and the BADP GitHub App
(**BMK BADP Engineering**) granted:

- `Administration: write` on the owner account (create repositories), and
- `Contents: write`, with each new repo added to the app installation.

Until then the factory produces a reviewable plan + local scaffold only.
Separately, per generated project, the owner provisions: Cloudflare API token
+ account ID as repo secrets (`CLOUDFLARE_API_TOKEN`,
`CLOUDFLARE_ACCOUNT_ID`), a D1 database (uncomment binding in
`wrangler.toml`), and a GitHub OAuth app if auth is wanted
(`GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` as Worker secrets). Secret
values never pass through the factory, chat, or logs — names only.

## Honest gaps

- Spec generation is deterministic rules, not a model: good enough to start
  and to lock tests against, but a free-route model enrichment step (with
  the deterministic spec as fallback) is future work.
- Generated auth is a status endpoint + provisioning contract, not a full
  OAuth flow; generated CRUD is one generic `items` resource. Feature tasks
  deepen these under locked tests.
- No live repo creation, Cloudflare provisioning, director wiring, or D1
  persistence in this PR — all gated follow-ups above.
- `wrangler@4` is fetched via `npx` in generated preview workflow; pinning
  an exact version + digest is a hardening follow-up.
