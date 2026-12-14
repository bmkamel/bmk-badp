# BADP free agent team (Phase 0, shadow)

Owner direction 2026-12-14: build working AI agents at zero added cost. This phase adds five agents and a general verifier, and runs them in **shadow mode only**. They produce evidence; they never open a PR, merge, deploy or write engineering tasks. The native engineering queue stays the only publisher.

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

The test author, implementer and reviewer are distinct roles on distinct teams, and the code checks this. Model output is parsed against fixed JSON contracts. A failed verification is never sent to the reviewer, and the review is bound to the exact proposal and evidence digests.

## Zero-cost admission (`src/free-model-budget.mjs`, migration 0021)

Caps are per model, set to a governed fraction (default 25%, maximum 80%, repository variable `BADP_FREE_TIER_FRACTION`) of free-plan limits verified on 2026-12-14:

- **Groq gpt-oss-120b and gpt-oss-20b:** 1,000 requests and 200K tokens per day each, and 8K tokens per minute.
- **OpenRouter free:** 50 requests per day without purchased credits.

At 25% the caps are 250 requests and 50K tokens a day per Groq model, and 12 OpenRouter requests a day. Tokens are estimated conservatively and never refunded. Unknown or paid models are denied. Groq stays disabled until `BADP_GROQ_FREE_VERIFIED=true`. Free-tier limits change, so re-verify them before raising the fraction. GitHub Models was retired on 2026-07-30 and is not an option. Cloudflare Workers AI is not used: on a paid Workers plan its overage is billed.

## Running

Manual only: **Actions → BADP Free Agent Team (shadow) → Run workflow** on `main`. Jobs:

1. **propose:** free model keys and D1 admission.
2. **verify:** no secrets and no network.
3. **review:** free model keys, plus autonomy metrics.

The artifacts hold the proposal, the evidence, the verdict and token usage. `BADP_ENGINEERING_PAUSED=true` blocks the run.

## Next phases

1. Measure shadow runs.
2. Let approved shadow candidates enter the native queue through its existing PR, CI, lease, pause and deployment gates.
3. Add a repair loop and Aider as an implementer.
4. Prove R1-G with two consecutive distinct tasks, one of them research-driven.
