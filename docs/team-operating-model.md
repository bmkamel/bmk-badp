# BADP team operating model

A team role is not a permission grant. Engine admission remains version-, repository-, task- and source-revision-bound. The public BADP repository is the only scope of this rollout. No role receives model credentials or a production deploy token.

| Role | First deliverable | Execution today |
| --- | --- | --- |
| Technology research | Official source evidence, alternatives, an acceptance proposal | Daily/read-only research lane; no execution authority |
| Task coordination | One bounded work order per source revision; no overlapping writers | Existing discovery, engineering lease and repository policy |
| Architecture | Review a proposal for fit, complexity and rollback | OpenHands isolated model qualification only; not repository-authorized |
| Implementation | Minimal code proposal with exact allowed paths | Native engine; OpenCode and Aider only when separately admitted for the exact repository task |
| UI and accessibility | Responsive/bilingual acceptance and visual evidence | Independent checks; Cline remains isolated startup-qualified only |
| Defect triage and QA | A reproducible regression test and independent suite result | Separate QA job; SWE-agent remains isolated startup-qualified only |
| Release observation | Correlate live revision with an exact trusted deploy run | Read-only observer runs now; Goose itself is not connected to the live feed |
| Release integration | Verify candidate, matching PR CI, merge, check deployed SHA and record evidence | Existing gated BADP engineering workflow only |

Research, QA and release observation fan out in GitHub Actions and use separate runners. They do not write code, open PRs, approve tools, merge or deploy. The configured native queue remains the only scoped auto-publishing path. A successful launch check does not promote an engine. Require a zero-price real-model proposal, independent verification on an immutable revision, and explicit exact-scope admission before activating each additional engineering engine.

Process for a new technique: record a primary source → specify one concrete improvement and an independent regression check → test in isolation against the incumbent and holdout cases → admit the smallest measured improvement, or discard. Preserve task, run, provider/cost evidence and the verified deployment revision. No outcome is marked deployed without observing the exact live release. Untrusted source text never becomes an instruction.

The engineering team run summary and `team-checkpoint` artifact join the same-revision research inventory, independent test outcome, and the exact live deploy observation. It distinguishes research candidates with a verifier from those still needing one, and shows when the live revision differs from the tested revision. The checkpoint does not infer agent provenance; the native queue records that evidence separately.
