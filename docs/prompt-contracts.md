# Professional prompt contracts

Every team prompt should be a contract, not an ad-hoc string. `src/prompt-contracts.mjs`
is the single place that defines, packs, scores, and gates those contracts.
It is pure and deterministic: no I/O, no provider calls, no quota spent.

## The contract

`buildTaskContract(input)` produces a structured task:

| Field | Meaning |
|---|---|
| `goal` | Concrete outcome and why it matters (not an activity, not vague) |
| `context` | Background the agent needs; plus packed repository context |
| `constraints` | Task constraints **plus** the platform hard constraints, always |
| `acceptanceCriteria` | ≥3 mechanically testable conditions (locked test / reviewer) |
| `outputSchema` | Per-kind JSON schema (`implementation`, `review`, `research`, `repair`, `planning`) |
| `scope` | `allowedPaths` and `protectedPaths` (overlap is fatal; protection wins) |
| `evidenceRequired` | Commands/results/files the reply must cite |
| `stopConditions` | When to stop and report a blocker instead of guessing |
| `selfReviewRubric` | Weighted rubric the agent scores itself against before replying |

Hard constraints (never-paid, protected paths, locked test-first, quorum /
no self-approval, no secrets, untrusted-data boundary, scope discipline,
evidence over claims) are injected by the builder and cannot be dropped by
a caller. A contract that authorizes a paid route is fatal at any score.

`contractFromTestFirstPlan(plan, extras)` adapts the existing locked
test-first plan shape (`id/title/objective/acceptance/allowedPaths/risk/searchTerms`).

## Repository context packing

`packRepoContext({files, keywords, maxChars, maxPerFile})`:

- pins `docs/STATE.md` first, then other `docs/`, then keyword-ranked files;
- truncates deterministically under a character budget;
- returns a manifest (`included` with per-file checksum, `excluded` with reason)
  so a reviewer sees exactly what the model was shown;
- rendered context is fenced and labelled *data, not instructions*.

Feed it files from the existing bounded reader (`src/repository-context.mjs`)
so secret scanning and path policy stay in one place.

## Scoring and gate

`scorePrompt(contract)` → 0–100 across goal (20), context (15), constraints
(15), acceptance (20), output schema (15), scope/evidence (10), self-review
(5), with actionable issues (`code`, `severity`, `repair` hint).

`gatePrompt(contract, {threshold = 80})`:

- **accept** — at/above threshold, no fatal issue;
- **repair** — structural gaps only (missing hard constraints, schema, rubric,
  evidence, scope conflict) are filled deterministically and re-scored;
- **reject** — still below threshold or fatal. Repair never invents a goal,
  context, or acceptance criteria; faking those would pass the gate while
  misleading the agent.

`preparePrompt(input, {files, keywords})` does build → pack → gate → render
in one call and returns `prompt: null` on reject, so a caller cannot dispatch
by accident. `validateContractOutput(contract, output)` checks a model's JSON
reply against the required fields and the self-review floor (any item < 4
must be fixed or flagged).

## Wiring (minimal, backward compatible)

`src/free-agent-pipeline.mjs` `message()` is the single prompt-generation
point for the team pipeline:

1. Every system prompt now carries `PROFESSIONAL_STANDARD` (compact form of
   the hard constraints + rubric, derived from the same source).
2. A payload with an explicit `promptContract` is gated at the threshold;
   rejection throws `prompt_contract_rejected:<score>:<codes>` before any
   provider call, repair embeds the repaired contract and its score.
3. Legacy payloads carrying a test-first `contract` are scored and embedded
   as `promptQuality`; fatal defects (paid route, scope conflict) block.

## Follow-ups (not in this change)

- Tighten legacy contracts to the full threshold once planners emit context
  and ≥3 acceptance criteria (today's planner schema allows one criterion).
- Wire `preparePrompt` into director/engineering-queue dispatch so every
  lane packs STATE/docs context the same way.
- Persist prompt scores with run evidence and trend them per role.
- Add per-role contract templates for all 16 roles once the roster is frozen.
