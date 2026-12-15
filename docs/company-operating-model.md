# BADP AI company: operating guide

BADP turns a product goal into scoped work with named owners, independent acceptance, and traceable releases. Since the 2026-12-15 restructure (PR #313) the roster has **16 essential active roles**; 28 former roles are retired-merged into essential owners (registry IDs preserved). See [STATE.md](STATE.md). A **role** is a reusable assignment and its required capabilities. A **worker** is a qualified instance with a lease for a specific assignment. The personnel manager proposes staffing; only a qualified runtime can claim a job. Roles listed, slots planned, workers actually active, and live-model calls made are four different counts. Idle roles consume no provider requests.

## Product lifecycle

| Stage | Owner and evidence required to continue |
| --- | --- |
| Intake | Product records the user goal, repository, measurable outcome, exclusions, cost ceiling, and intended release destination. |
| Design and staffing | Architecture splits the work. The personnel manager assigns one accountable owner per package and names independent acceptance before work starts. |
| Delivery | The builder pins the source revision, works inside its permitted sandbox, and returns a candidate with a rationale, changed paths, known risks, and reproduction steps. |
| Acceptance | A worker other than the author checks the exact candidate in a clean environment with no publication credentials. It records results, gaps, and a pass or fail. A failed or stale candidate goes back to the builder. |
| Release and observation | The existing BADP engineering queue owns publication. It applies the project's approval and CI gates. Operations verifies the deployed revision against the expected merge, preserves rollback evidence, and distinguishes a green CI run from a confirmed release. |
| Close | Product records what shipped and which risks remain. Stop completed or failed assignments; do not spawn replacement loops. |

Each handover records the project and task IDs, role and worker, source revision, scope, candidate revision or artifact, checks, status, and next owner. Keep planned, claimed, candidate ready, checks passed, published, and deployment verified distinct. Record the actual generation method: model, reviewed transform, or fixture. A green isolation test or a synthetic result does not certify live authorization.

## How the personnel manager builds a squad

1. Split independent work by repository, path, capability, and acceptance target. Write leases must not overlap. A read-only reviewer can work alongside a builder; release operations for one destination remain serialized.
2. Select vetted role templates and adapters. Bind assignments to the qualified adapter version and permitted operation. If qualification is missing, queue training or block the assignment. A startup check cannot authorize a write.
3. Start the smallest useful squad within the worker and provider budgets. Queue overflow and retire temporary workers after completion or lease expiry. A temporary specialist can combine approved capabilities in a sandbox. It cannot mint credentials, broaden file or network access, add an unapproved provider, or raise the cost ceiling. Model-only jobs wait if the free quota is exhausted.
4. Keep personnel management separate from acceptance and release ownership. The manager can schedule, track, and stop work; it cannot grant itself tools or waive approval, verification, or policy. Keep the existing pause and rollback controls intact.

## Run the coordination pilot

From the repository root:

```sh
node scripts/company-shift.mjs
node scripts/company-shift.mjs /tmp/badp-company-shift.json
```

The optional path saves the report. The coordination logic lives in `src/company-orchestration.mjs`. The `company-coordination` job in **BADP Engineering Team Lanes** exercises the plan and checks independently. This lane does not call a paid model, change the portal, grant repository access, or publish. A generated temporary squad in this sample is sandbox-only. The report is evidence of coordination, not that every roster role was instantiated or that any new model actually ran.

## First cross-team assignment: release provenance

Use a read-only audit of [BADP PR #162](https://github.com/bmkamel/bmk-badp/pull/162) to improve how the dashboard distinguishes checks from deployment. Product defines the status questions. QA independently checks the one-file change and exact PR-head CI. Release audit links the native task, generation method, merge SHA, and Cloudflare deployment. Operations compares the live served SHA, reporting a superseded historical release separately if necessary. The personnel manager records the assignments and their claims without touching the current implementation.

Acceptance requires one evidence record per task covering the provider or reviewed transform, exact CI run, merge SHA, deployment result, and observed public health response. For #162, record that the free quota was exhausted and BADP used a reviewed transform. The audit can run alongside the next native engineering task, with no model calls, public writes, or deployments.

The current repository roster contains 41 roles across ten departments. The read-only job creates a temporary mobile-observability squad assignment and independently tests three synthetic scenarios: deployed/current, checks passed but a different revision is served, and checks not passed. The tested GitHub workflow has no write or model credentials. The report deliberately counts ten planned assignments and zero leased model workers for this pilot.

## Company director approval

For the admitted mobile dashboard contracts, independent QA must pass before the pinned gpt-oss 20B director reviews the exact candidate. The director can stop the pipeline. On approval, a same-run artifact binds the decision to the task, candidate digest, base revision, and model checkpoint. The existing native publisher then revalidates that approval and still checks owner pause, the exact candidate, exact PR CI, the publication lease, and live Cloudflare revision. The model never receives publishing credentials or expands the eligible scope. A refusal, missing proof, stale approval, invalid output, or unsuitable runner blocks publishing rather than silently falling back.


## Roster restructure (2026-12-15)

Owner direction: keep only essential employees, redefine roles/tasks, raise
skills to maximum, expand who may approve/merge/publish, and let the HR
manager hire only on demonstrated necessary need. Implemented in
`src/roster-restructure.mjs` as an overlay on the 44-role registry (IDs and
history preserved for DB compatibility):

- **16 essential active roles**: company-director (GM), staffing-scout (HR
  manager), public-researcher, product-owner, solution-architect,
  unit-test-specialist, frontend/backend/maintenance engineers, quality-lead,
  scope-reviewer, application-security, implementation-lead, skills-assessor,
  release-verifier, release-observer. Each has a redefined mission, tasks,
  inputs/outputs, authority limits, and skills pinned at max level (5) with
  re-qualification evidence required before assignment.
- **28 retired-merged roles** map into an essential owner (e.g. browser-qa →
  quality-lead, capacity-planner → staffing-scout); they receive no new
  assignments. The office shows only the active roster
  (`activeOfficeRoster`).
- **Approval quorum**: 6 authorized approvers (director, solution-architect,
  quality-lead, scope-reviewer, application-security, implementation-lead);
  any 2 distinct approvals pass. **Publisher pool**: 4 roles (director,
  quality-lead, release-verifier, release-observer); any 1 may publish after
  quorum. Independence is preserved: implementer and test author can never
  approve or publish their own candidate.
- **HR manager hiring**: hires one instance only when evidence crosses a
  threshold (queue depth ≥ 8, longest blocked ≥ 120 min, or throughput
  < 1/hour), bounded by max headcount 20, retiring instances idle ≥ 72h.
  Every decision returns its evidence for logging.

### Live wiring

- **Publish path** (`src/research-publication.mjs`, called by
  `scripts/research-publish.mjs`): publication now requires the approval
  quorum (2 distinct approvers from the 6-pool, implementer and test author
  excluded) and a publisher from the 4-pool, or it holds with
  `approval_quorum_not_met` / `publisher_not_authorized`. New handoffs record
  `implementer`, `testAuthor`, `approvals` (quality-lead + scope-reviewer)
  and `publisher` (release-verifier) explicitly in `createResearchHandoff`,
  and the published PR body cites the quorum and publisher.
  **Backward-compatible fallback:** handoffs produced before approver records
  existed carry no `approvals` list; for those, the two distinct independent
  checks already enforced (accepted offline verification → quality-lead,
  independent model review → scope-reviewer) form the quorum and the
  publisher defaults to release-verifier, so in-flight lanes never deadlock.
  Recorded approvals are always judged on the records alone.
- **HR hiring check** (`scripts/director-assignment.mjs`, assign stage):
  every director cycle, staffing-scout evaluates `hrStaffingDecision` from
  live evidence (qualified essential headcount, qualification queue + active
  assignments, longest blocked duration, deployed throughput last hour),
  stores the decision in the cycle goals, and logs it with its evidence to
  the office activity feed. Logging only — a hire decision grants no
  execution or approval authority by itself.

