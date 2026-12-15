# BADP free agent team

> Current state (2026-12-15): lanes are live, not shadow-only — first bot publication PR #314. See [STATE.md](STATE.md) for proven vs pending claims, routes, and guardrails. Sections below describing shadow/manual-only operation or private-repo minute limits are historical where they conflict with STATE.md.

Owner direction 2026-12-14: build working AI agents at zero added cost. Research lanes prepare candidates in shadow stages (propose, offline verify, independent review). Only a candidate with an approved `handoff_ready` bundle enters the trusted publication stage (`scripts/research-publish.mjs`), which re-derives every digest without model-provider keys or executing model-authored code, then passes the native gate: PR, BADP CI, the workspace preview director for preview runtime paths, merge, deploy and live `sourceSha` verification. `BADP_ENGINEERING_PAUSED` and the D1 emergency stop block publication; stale, duplicate or held candidates publish nothing.

## Why

Each task kind used to need a hand-written contract and regex verifier for one CSS line in `preview/chat-page.mjs`. All seven contracts are done, so the queue reports `No eligible engineering task`. Only 12 of 180 merged PRs (6.7%) were published by BADP itself. The bottleneck is task supply and verification, not pipeline speed (a full cycle takes about four minutes).

## Test-first verification (`src/test-first-verifier.mjs`)

Replaces one regex per task kind for low-risk paths (`preview/`, `public/`, `docs/`). Authentication files, the Worker entry point and governing documents remain protected.

1. An independent test author writes `test/agent-<id>.test.mjs`. It is locked by SHA-256 and statically limited to `node:test`, `node:assert`, read-only `node:fs` and the contract's own files: no network, processes, environment or writes.
2. The locked test must **fail on the base** revision. A test that already passes proves nothing.
3. The candidate's find/replace patches must stay inside the contract paths. Each `find` must be unique, and size limits apply.
4. The locked test must **pass on the candidate**, and the **whole repository suite** must pass.
5. Tests run with an empty environment. In the workflow they also run in a network namespace with no network and no credentials.

## Agents (`src/free-agents.mjs`)

| Agent | Roster role | Free route | Authority |
|---|---|---|---|
| researcher | public-researcher | Groq gpt-oss-20b, then OpenRouter free | Read allowlisted sources |
| planner | product-owner | Groq gpt-oss-120b, then OpenRouter free | Propose one low-risk contract |
| test-author | unit-test-specialist | Groq gpt-oss-120b, then OpenRouter free | Write the locked test |
| implementer | frontend-engineer | Groq gpt-oss-20b, gpt-oss-120b, then OpenRouter free | Propose patches |
| reviewer | company-director | Groq gpt-oss-120b, then OpenRouter free | Approve or hold (shadow) |

The test author, implementer and reviewer are distinct roles on distinct teams, and the code checks this. Model output is parsed against fixed JSON contracts. Every request carries the exact output schema. When a reply fails parsing or validation, the model gets one repair turn that shows the specific error (for example `invalid_advice_recommendations`). A second failure is final, so a repair costs at most one extra free request. A failed verification is never sent to the reviewer, and the review is bound to the exact proposal and evidence digests.

## Zero-cost admission (`src/free-model-budget.mjs`, migration 0021)

Caps are per model, set to a governed fraction (default 25%, maximum 80%, repository variable `BADP_FREE_TIER_FRACTION`) of free-plan limits verified on 2026-12-14:

- **Groq gpt-oss-120b and gpt-oss-20b:** 1,000 requests and 200K tokens per day each, and 8K tokens per minute.
- **OpenRouter free:** 50 requests per day without purchased credits.

At 25% the caps are 250 requests and 50K tokens a day per Groq model, and 12 OpenRouter requests a day. Tokens are estimated conservatively and never refunded. Unknown or paid models are denied. Groq stays disabled until `BADP_GROQ_FREE_VERIFIED=true`. Free-tier limits change, so re-verify them before raising the fraction. GitHub Models was retired on 2026-07-30 and is not an option. Cloudflare Workers AI is not used: on a paid Workers plan its overage is billed.

## Running

Manual only: **Actions → BADP Free Agent Team (shadow) → Run workflow** on `main`. Choose **qualify-wave** (with a wave number) or **shadow-task**. A shadow task runs these jobs:

1. **propose:** free model keys and D1 admission.
2. **verify:** no secrets and no network.
3. **review:** free model keys, plus autonomy metrics.

The artifacts hold the proposal, the evidence, the verdict and token usage. `BADP_ENGINEERING_PAUSED=true` blocks the run.

## All 41 roles (`src/role-activation.mjs`, `src/deterministic-roles.mjs`)

Every roster role has exactly one activation plan:

- **16 deterministic roles** use no model, because their judgement is fully specified: release, QA, scope, capacity, curation and analysis checks. Each one qualifies by running its real logic on a fixture.
- **25 model roles** run on rotated free routes:
  - 4 can ship low-risk patches through test-first verification: frontend engineer, technical writer, localization specialist and maintenance engineer.
  - 5 are **propose-only**: backend, data, integration, platform and build engineers. `src/`, `db/` and the workflows have no trusted verifier yet, and the blueprint rates those changes medium or high risk.
  - The rest advise, plan, test, research or review.

| Wave | Roles | Model roles | Focus |
|---|---|---|---|
| 1 | 12 | 5 | Core loop: planner, test author, implementer, director, researcher, plus 7 deterministic checks |
| 2 | 10 | 7 | More shipping roles, integration tests and design advisors, plus browser, accessibility and performance QA |
| 3 | 12 | 8 | Architects, implementation lead, discovery, tool and competitive research, plus curation, efficiency, observability and improvement analysis |
| 4 | 7 | 5 | Propose-only engineers, plus release readiness and rollback verification |

A role is not trusted because it is declared. Each model role qualifies by doing its real job once on a public synthetic fixture, with a deterministic judge:

- **Advice** must address the fixture.
- **Research** must cite only the supplied source.
- **Contracts** must be low risk.
- **Tests** must fail on base and pass on the reference solution.
- **Patches** must pass the locked test and the suite.
- **The director** must approve a good candidate and reject a failing one.

Run **qualify-wave** in the workflow, review the artifact, then add the roles you admit to the repository variable `BADP_QUALIFIED_ROLES`. Wave 1 is the default. The squad for each task comes only from qualified roles: the implementer is chosen by path and topic, and at most two advisors comment first.

## Rotation across free quotas (`src/free-route-rotation.mjs`)

Rotation happens **across distinct free providers and models**. It never rotates across several accounts or keys for one provider: blueprint section 8 forbids rotating backup keys to evade limits, and providers' terms prohibit it. Route order:

- **Large tier:** Cerebras gpt-oss-120b, Groq gpt-oss-120b, Groq gpt-oss-20b, Cerebras qwen-3.8-27b, Workers AI Gemma 4 26B, OpenRouter free, then the local Qwen2.5-Coder 7B.
- **Small tier:** Cerebras qwen-3.8-27b, Groq gpt-oss-20b, Groq gpt-oss-120b, Cerebras gpt-oss-120b, Workers AI Gemma 4 26B, OpenRouter free, then the local model.

Cerebras (`src/cerebras-transport.mjs`) reads its key only from the `CEREBRAS_API_KEY` Actions secret. It uses the account's free trial credit, with limits from the [Cerebras rate-limit page](https://inference-docs.cerebras.ai/support/rate-limits) checked 2026-12-14: gpt-oss-120b allows 5 RPM and 1M tokens/day. BADP admits at most the configured fraction of that per model per day. When the credit is spent (HTTP 402) or a limit is hit (429), the route fails over like any other free route. BADP configures no billing, so nothing can be charged. The engineering queue tries Cerebras first, then OpenRouter, then Groq.

Cloudflare Workers AI (`src/workers-ai-transport.mjs`) is called over the REST API (`/ai/v1/chat/completions`) from Actions, not through the deployed Worker's binding. Its token comes only from the `CLOUDFLARE_WORKERS_AI_TOKEN` secret, created from the "Workers AI" token template (Workers AI Read + Edit). The deploy token `CLOUDFLARE_API_TOKEN` is never used for inference. The model is `@cf/google/gemma-4-26b-a4b-it` (9,091 Neurons per M input, 27,273 per M output tokens, [pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/) checked 2026-12-14). The free allocation is 10,000 Neurons/day, and on Workers Paid anything above it is billed, so BADP records 300K tokens/day as the ceiling: even if every token were output that is 8,182 Neurons, and the default fraction admits 75K tokens (at most about 2,000 Neurons). A daily-allocation error (4006) cools the route until the next UTC day; a busy error (3040) cools it for a minute. Run the workflow with `task: probe-workers-ai` to make one small call through this route only.

When a route fails, the error decides what happens:

- **Rate limit:** the route cools down for 60 seconds.
- **Outage:** the route cools down for 120 seconds.
- **Quota denial:** the route is blocked until the next UTC day.
- **Security, cost or contract failure:** the request stops; nothing is rotated.

The local route is a pinned, digest-checked GGUF on llama.cpp, bound to loopback on the runner (`scripts/local-model-server.sh`, workflow input `local_fallback`). It has no quota, so work slows down instead of stopping. If no route is eligible, the work is deferred. There is no paid path.

## Capacity (estimates to confirm with measured runs)

- **Qualifying all 25 model roles** takes about 26 calls and roughly 80K tokens. That fits in one day within the 25% Groq caps (2 × 50K tokens), and the local model takes any overflow.
- **Running all 41 roles on every task** is neither realistic on free tiers nor useful. The 16 deterministic roles cost nothing. A task uses a squad of 4 to 6 model calls, about 20K to 30K tokens: roughly 3 to 5 tasks a day on Groq at 25%, or 10 to 15 at 80%. The local model keeps going after that, at about 25 to 30 minutes per task on a 4-vCPU runner.
- **Groq's 8K tokens per minute** limits each model to about two large calls a minute, so 25 roles cannot all run at the same moment. Waves and squads are the realistic path.

## Next phases

1. Measure autonomous runs: publication rate, holds by reason, interventions per task.
2. Add a repair loop and Aider as an implementer.
3. Prove R1-G with two consecutive distinct tasks, one of them research-driven.
4. Widen the registered research contracts beyond the current four gaps, one reviewed contract at a time.


## Beehive parallelism (repository now public)

The repository was made public on 2026-12-15 after a clean secret scan, so standard GitHub Actions minutes are unlimited; the scarce resources are now free model quotas and the D1 daily read quota. Historical note: while private, minutes were the scarce resource (2,000 included minutes/month),
not model quota. The beehive shape is therefore: many independent lanes,
short cloud calls, and a hard cap on simultaneous runners.

- **Twelve disjoint lanes** (`src/beehive-contracts.mjs`): each lane owns one
  low-risk preview file, so up to twelve contracts can be prepared,
  implemented and reviewed concurrently without editing the same file.
  Publication remains serial through the existing publish gate, which
  re-checks base/head and pause before every merge.
- **Contract supply** (`generateBeehiveContracts`): ranked research gaps
  without a hand-registered plan become bounded low-risk contracts
  deterministically (same gap, same lane, same contract id). Gap text is
  untrusted data and is reduced to a slug; the objective is a fixed template.
  Protected paths can never be assigned, and the locked-test, independent
  review and publication gates are unchanged.
- **Capacity preflight** (`src/provider-capacity.mjs`) now derives its caps
  from the verified free limits scaled by `BADP_FREE_TIER_FRACTION`, instead
  of a hard-coded 8 requests/day/provider. At the default 25% the daily
  admission ceilings are Cerebras 1,200 requests, Groq 500, Workers AI 75
  and OpenRouter 12; at 80% they are 3,840 / 1,600 / 240 / 40. Setting the
  repository variable `BADP_FREE_TIER_FRACTION` to `0.8` therefore roughly
  triples admitted cloud work while staying inside every verified free
  limit. Re-verify provider limits before raising it.
- **Route exchange**: cloud routes prepare and the local Qwen2.5-Coder 7B
  reviews, or the reverse, under the existing independence rule (reviewer
  route family differs from implementer). The local route has no quota but
  is slow on a 4-vCPU runner and its model download costs Actions minutes,
  so in research lanes it starts only when the repository variable
  `BADP_LOCAL_FALLBACK` is `true`. With it off, quota exhaustion defers work
  to the next window instead of spending minutes.
- **Minute guardrail**: the lane matrix caps `max-parallel` at 10 and each
  lane job keeps its existing timeout. Ten lanes twice an hour can still
  exhaust the private-repo minute allowance in days if every lane runs to
  its timeout; watch the Actions usage page and lower the schedule or
  `max-parallel` before the allowance is spent. There is no paid fallback:
  when minutes or quotas run out, work defers, it does not bill.

Activation checklist (repository secrets/variables, one key per provider —
never rotate backup keys to evade limits):

| Route | Secret | Variable |
|---|---|---|
| Groq | `GROQ_API_KEY` | `BADP_GROQ_FREE_VERIFIED=true` |
| Cerebras | `CEREBRAS_API_KEY` | — (trial credit expires; see below) |
| SambaNova | `SAMBANOVA_API_KEY` | — (account must have no payment method linked) |
| Workers AI | `CLOUDFLARE_WORKERS_AI_TOKEN` | — |
| OpenRouter free | `OPENROUTER_API_KEY` | — |
| Z.ai GLM Flash | `ZAI_API_KEY` | — (permanently free Flash models; limits unpublished) |
| Gemini Flash | `GEMINI_API_KEY` | — (public prompts only; free-tier data trains Google products) |
| NVIDIA NIM | `NVIDIA_API_KEY` | — (prototyping licence only, ~40 RPM) |
| DeepInfra | `DEEPINFRA_API_KEY` | — ($5 signup trial; expires) |
| Cohere | `COHERE_API_KEY` | — (trial key, 1,000 calls/month, evaluation only) |
| LLM7 | `LLM7_API_KEY` (optional) | — (keyless gateway, fragile limits) |
| OVHcloud AI Endpoints | — (keyless) | — (2 req/min per IP, emergency route) |
| Pollinations | — (keyless) | — (100/day per IP, legacy, emergency route) |
| Local Qwen 7B | — | `BADP_LOCAL_FALLBACK=true` (research lanes) |
| Admission fraction | — | `BADP_FREE_TIER_FRACTION=0.8` (optional, default 0.25) |

SambaNova Cloud is wired as the eighth route: its standing free tier (no
payment method linked) allows 20 RPM, 20 requests/day and 200K tokens/day
per model (checked 2026-12-15), admitted at the governed fraction like
every other route. Cerebras is a $5/30-day trial requiring a card, not a
standing free tier: expect that route to die at trial expiry and never make
it a production dependency. Eight further free routes are wired behind the
same admission: Z.ai GLM Flash (permanently $0, unpublished dynamic limits,
conservative caps), Gemini Flash (key-gated, explicitly public prompts only
because free-tier data trains Google products, unpublished per-project
limits), NVIDIA NIM (key-gated, ~40 RPM, prototyping/research/testing
licence only), DeepInfra ($5 signup trial, expiry risk), Cohere (trial key,
1,000 calls/month, evaluation licence), and the keyless emergency gateways
OVHcloud (2 req/min per shared runner IP), LLM7 (fragile unpublished
limits) and Pollinations classic (100/day per IP, legacy). Keyless routes
run with strict admission caps; key-gated routes stay disabled until their
secret exists. One key per provider, never rotated to evade limits.
Mistral's free API, Hugging Face free credits and GitHub Models no longer
exist as free routes.


## No-idle work supply

A lane must never exit empty while the team is unpaused. Supply is layered:

1. **Current-revision research** — proposals with a passed baseline on the
   running base, as before.
2. **Ancestor rebase** — research and baselines recorded on a recent ancestor
   revision (7 days) stay eligible after a merge when neither the contract's
   target files nor its baseline suite changed since that revision. The
   propose job proves ancestry with git and passes the real diff; a changed
   target, a non-ancestor, or a shallow checkout skips the stale contract.
   Finished gaps are blocked globally, so rebasing never redoes done work.
3. **Maintenance fallback** — a lane with no eligible research gap claims the
   next unclaimed theme from a fixed trusted catalog (empty/error/loading
   states, keyboard focus, reduced motion, bilingual labels, status
   evidence, responsive layout) for its own file. Each lane+theme is
   single-use per round (12 lanes x 8 themes before a new round), under the
   same pause, attempt-cap, cooldown, locked-test and independent-review
   gates. Unlaned callers keep research-only semantics.
4. **Baseline auto-refresh** — same-base passed baselines carry forward into
   every director cycle's outcomes (eligibility no longer vanishes on the
   second cycle), and ancestor baselines re-run their suite keyed to the
   current base instead of being forgotten.

Scheduling needs no enable variables: the director runs every 10 minutes,
research lanes chain after each successful director run on the same SHA and
also fire on their own `17,47` hourly cron; only
`BADP_ENGINEERING_PAUSED=true` stops them. That cadence is bounded by
Actions minutes, not by supply: a full 12-lane wave costs roughly
12 lanes x 6 jobs, so even at ~2 billed minutes per job a wave is ~144
minutes and the 2,000 included private-repo minutes last about two weeks
of twice-daily waves — far less at the chained 10-minute cadence if every
lane does full work. When minutes run out, work defers; it does not bill.

## D1 read economy (5M rows/day free tier)
Office poll 60s + 60s server cache (stale-if-error), chat poll 30s, per-process SELECT caching in lanes, indexes in db/0026. Estimate: office open 8h/day was ~2,880 polls x ~1,500 scanned rows = 4.3M rows/day alone; now ~480 polls, most cache hits, <0.2M. Chat poll 3s->30s cuts its reads 10x. Lane reference reads (roles/control/cycles) cached per run instead of per stage. Quota exhaustion defers with `d1_quota_deferred`, no retry hammering.

