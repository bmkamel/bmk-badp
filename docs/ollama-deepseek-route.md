# Ollama Cloud DeepSeek-V4.1-Flash-1214 — evaluated, NOT enabled (paid)

Evaluated 2026-12-16 against official Ollama pricing/docs.

## Verdict
Paid only. Do NOT add to BADP free routes and do NOT enable.
Never-paid guard applies: unknown/paid models are denied.

## Evidence (official)
- Pricing: https://ollama.com/pricing (crawled 2026-12-16)
  - $0 plan is "Pay as you go — Pay per token for every cloud model",
    3 concurrent requests, no included usage credits listed.
  - Pro $16.67/mo billed annually ($200) incl. $60 usage credits/mo;
    Max $100/mo incl. $300 credits/mo, 10 concurrent.
  - deepseek-v4.1-flash: $0.30 input / $0.006 cached / $1.20 output
    per 1M tokens; off-peak half: $0.15 / $0.003 / $0.60.
    Off-peak outside 12:00-18:00 UTC weekdays, all weekend.
  - "Pay as you go accounts pay for each request with usage credits."
  - No published free cloud allowance for this model.
- API/auth (docs.ollama.com): direct cloud at https://ollama.com/api
  and OpenAI-compatible https://ollama.com/v1; Bearer OLLAMA_API_KEY
  (secret name only: OLLAMA_API_KEY). Keys do not expire, revocable.
  CLI model name: deepseek-v4.1-flash:1214-cloud.
- Privacy: zero data retention; prompt/response never logged or
  trained on; partners required no logging/no training/ZDR;
  hosted primarily US, may route Europe.

## If owner later approves paid escalation
Re-evaluate as a capped paid route only with explicit owner approval,
hard monthly cap, off-peak scheduling, and balance check via
GET https://ollama.com/api/balance before admission.
Local run is free but 511GB download / ~512GB unified memory —
not viable in GitHub Actions.

## Benefit if paid
Strong coding/agent model (vendor-reported Terminal-Bench 4.1 61.1,
1M context, parallel tool calls, vision) at low per-token price;
could raise task-size ceiling. Not usable under current never-paid rule.
