# Review repair loop

Team #173 funnel: propose 12, verify 4, review 4, publish 0 (3 rejects, 1 capacity).

Diagnosis: a verified candidate rejected by the reviewer was finished as
`retryable_qa_candidate`, so the next attempt got generic QA feedback, the
reviewer reasons were lost, and the second reviewer re-judged the identical
candidate with no repair and no evidence-grounding instruction.

Fix: verified+reject finishes as `retryable_review_reject` with fixed trusted
repair feedback; reviewer reasons are classified into fixed categories
(scope, acceptance, accessibility/RTL, security, regression, evidence,
clarity, unspecified) for the artifact/log only — raw model text is never
stored or replayed as instructions. The second independent reviewer must
check each first reason against the patches/checks and approve unless a
concrete in-scope defect is visible. The next claim carries the repair
feedback to test author and implementer, then locked verification and
independent review run again before any publish. Governance unchanged:
locked test, independent reviewer, quorum/publisher, protected paths, pause,
free routes only.
