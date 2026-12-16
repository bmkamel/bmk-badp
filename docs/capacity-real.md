# Real capacity accounting

Diagnosis (team #97, review free_capacity_exhausted, publish skipped):
routes were not all truly exhausted. Admission charged bytes/3 plus the
full 2048 completion allowance and never refunded, so a ~3.5K-token call
burned ~6-8K of daily budget; Groq's 160K/day cap at fraction 0.8 allowed
only ~20 such calls. Keyless routes sat at the end of rotation, and the
review prompt exceeded the local Qwen 8192-token context, so the no-quota
fallback could not rescue review either.

Fix: realistic estimate (bytes/4 + typical completion), reconcile to
provider-reported usage after every call (refund/extra charge), compact
review payload and skill section, keyless+local prioritized for critical
implement/review stages, adaptiveLaneCount for shrinking lanes as the
day's capacity is spent. Governance unchanged: governed fraction of
verified free limits, never-paid, independent review, quorum, pause.
