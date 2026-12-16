# Role skill packs

Structured, advisory playbooks injected into agent prompts so each of the
essential roles works from a shared professional standard instead of a generic
instruction. Source of truth: `src/role-skills.mjs` (pure, deterministic, no
network/secrets/provider calls). Tests: `test/role-skills.test.mjs`.

## Packs

| id | Covers |
|---|---|
| `frontend` | UI truthfulness, accessibility, responsive layout |
| `backend` | API contracts, idempotency, failure modes |
| `database` | Idempotent migrations, grant verification, query economy |
| `security` | Least privilege, secret hygiene, negative auth cases |
| `testing` | Red-green regression, locked-contract respect, flakes |
| `devops` | Workflow root-cause, deploy verification, self-recovery |
| `product` | Vertical slices, honest claims, evidence reporting |
| `research` | Primary sources, free-route verification, decision close-out |
| `prompt-engineering` | Eval-driven prompts, schema output, injection guards |

Each pack carries: selection keywords/path/role hints, principles, a numbered
playbook, a done-checklist, anti-patterns, deliverables, and >=3 proficiency
benchmarks (task, pass criteria, metric, required evidence, minimum
independent verifications).

## Proficiency evidence

Levels: 0 unproven, 1 assisted, 2 independent, 3 proficient, 4 mentor.
`evaluateProficiency(packId, evidence)` counts only passed benchmarks with a
linked artifact; level 3 requires every benchmark double-verified
independently, level 4 adds a verified teaching artifact. A self-claimed level
is never evidence, and proficiency never changes merge quorum, protected-path
rules, or approver authority.

## Loader / prompt injection

Wired into the central prompt builder `message()` in
`src/free-agent-pipeline.mjs`: every agent system prompt now carries the
single most relevant pack, selected from `agent.role`, the task/contract
title+objective, and `contract.allowedPaths`, rendered compact and capped at
1600 chars so the free per-request budget (<16 KB, asserted in tests) holds.

Other prompt builders can opt in the same way:

```js
import { injectSkillPacks } from "./role-skills.mjs";
const prompt = injectSkillPacks(basePrompt, {
  role: agentRole, task: taskTitleOrBody, paths: touchedPaths,
}, { limit: 1, maxChars: 1600, compact: true });
```

Selection is deterministic (score desc, pack id asc), capped (default 2 packs /
6000 chars), idempotent (a prompt already carrying the
`<!-- badp:role-skills:v1 -->` marker is returned unchanged, so chained
builders cannot double-inject), and always ends with the governance footer:
locked tests, protected paths, quorum, and the never-paid free-route rule
outrank every pack. Explicit selection is available via
`{ skillIds: ["security"] }`; `includeBenchmarks: true` renders benchmark
definitions into the section for qualification tasks.

## Governance

Skill packs are guidance, not authority. They must never instruct weakening
locked tests, touching protected paths outside their gate, bypassing quorum,
or using a paid route when a free quota is exhausted (defer instead). A test
asserts no pack contains such instructions; `validateSkillPacks()` enforces
pack/benchmark structure in CI.
