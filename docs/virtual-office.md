# BADP virtual office: control room

`/dashboard/office` (private, read-only) shows who is working on what, where work is blocked, who owns the next action, and what shipped. Data comes from `GET /api/office`, which reads D1 only and never calls a model.

## Status rules (`preview/office-state.mjs`)

Each role has exactly one status, taken from the first rule that matches:

| Status | Rule |
|---|---|
| Running | Latest `agent_activity` row is `running` and less than 45 minutes old. It links to its task and its Actions run. |
| Waiting on you | Latest row is `needs_owner`, for example a role that passed qualification but is not yet admitted. |
| Not verified | No `agent_roles` record for the role. The office never assumes qualification. |
| Needs qualification | `agent_roles.qualified = 0`. The role shows its qualification task: `qualify-wave N`. |
| Blocked | A `running` row that went stale, a failure in the last 24 hours, or ownership of a blocked task. |
| Assigned | The role is the accountable owner of an open task. |
| Completed | A `done` row in the last 24 hours. It links to the run as evidence. |
| Available | Qualified, with nothing assigned. The office does not invent work for it. |

## Assignment board: one accountable owner per task

Ownership is a fixed rule on the task's recorded state. It names who owns the next action. It does not mean an agent has started the task.

| Task state | Owner | Next action |
|---|---|---|
| Intake `needs_scope` or `paused` | You | Add scope, or resume |
| Intake `queued` or `inspected` | product-owner | Inspect the request and write one contract |
| Queue `queued` | implementation-lead | Picked up by the next scheduled run |
| Queue `running` | frontend-engineer | Implementation in the linked run |
| Queue `blocked` | maintenance-engineer | Diagnose the block (`attempts_exhausted`: rebase and revalidate) |
| Queue `paused` | You | Resume |
| Queue `verified` | release-verifier | Shipped; confirm the deployed revision |

Evidence links are built only from this repository's own run, PR and commit identifiers. Anything else in the stored evidence field is ignored.

## Role review (`preview/office-roles.mjs`)

Each of the 41 roles has one specialty, a decision authority, inputs, outputs and one handoff. Implementation, verification and release approval stay separate:

- **Implementers propose.** Frontend, maintenance, technical writer and localization roles propose patches. The backend, data, integration, platform and build engineers are propose-only and hand off to you.
- **Verifiers can block but cannot implement.** These are the quality lead, scope reviewer, test authors and the browser, accessibility and performance QA roles.
- **Only the company director approves or holds.** Release roles check releases read-only and never publish or roll back.

Overlapping pairs are split by authority:

- **Planning and building are split.** Architects plan and their matching engineers propose: the data architect hands off to the data engineer, and the integration architect hands off to the integration engineer.
- **Scope and allocation are split.** The product owner decides what changes, and the implementation lead decides who implements it.
- **Research has one curator.** The three researchers report to the knowledge curator, who alone feeds the product owner.
