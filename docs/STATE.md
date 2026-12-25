**Last updated: 2026-12-25 (Asia/Dubai). Lane unblock + D1 write economy (agent-authored, not autonomous proof): preview/office-page.mjs was 77,922 bytes, above the 60,000-byte editable-file cap in free-agent-shadow, so office-page feature12/feature13 tasks could never be claimed; split into preview/office-page.mjs (27,059) + preview/office-client.mjs (51,531, client + floor/coordination/motion, re-exported, officeScript unchanged), guarded by test/lane-file-size.test.mjs for every lane. D1 daily rows-written cap was exhausted 2026-12-25, stopping claim/implement until the UTC reset (04:00 Dubai); write reductions merged for after reset: migration db/0030 drops duplicate index agent_activity_started (identical to agent_activity_recent), research_proposals unchanged re-persist is a no-op, agent_roles sync writes changed rows only. Reducing writes cannot resume the team before the quota reset once the cap is hit. Feature12: 1/24 bot-published (#709 timeline panel); feature13 idea reports: none published yet. Pause gate, least privilege, protected paths, free-only unchanged.**

**Last updated: 2026-12-25 (Asia/Dubai). Owner idea-research assignment (agent-authored intake, not autonomous proof): embedded BADP team itself must research/propose NEW project ideas (any field, tools/games allowed, Gulf/Arab/global, sourced demand, ranked fast-build/fast-sell, MVP/price-hypothesis/first-customers/risks/free-first/licence per idea); agent seed candidates demoted to examples only, not an owner choice list. Intake `ideaResearchIntake`/`validateIdeaResearchReport` in src/new-project.mjs; 24 feature13 catalog tasks (two scope x field slices per lane, all 12 lanes, catalog 283 -> 307) for normal-cycle pickup only — NO manual dispatch. Idea-research claims fetch public demand sources (HN Show HN, GitHub Arabic/SaaS/games) for the researcher and pass sourced findings to the implementer. Pause gate, least privilege, protected paths, free-only unchanged. Next: verify bot claim/publication of a feature13 report on scheduled/bot-dispatched runs; until then team delivery is unproven.**

**Last updated: 2026-12-25 (Asia/Dubai). D1 rows-read fix (agent-authored, not autonomous proof): Cloudflare alerted badp-engine-r1 at 78% of the 5M free daily rows-read cap (~4.07M/24h); top three agent_activity statements were ~86% because the claim index (role_id, phase, route, task) cannot seek route/task when phase is absent, so each claim count(*) scanned ~9k director rows. Migration db/0029_agent_activity_read_indexes.sql adds predicate-shaped indexes (role/route/task, role/phase/task, role/state/started, run/role/phase), registered in the deploy migration runner (quota-deferred, idempotent, no data deletion, no plan upgrade); team-batch idle check split from OR into two NOT EXISTS so each half seeks. Test test/d1-agent-activity-indexes.test.mjs proves on 9,000 seeded rows: count plan SCAN -> SEARCH USING COVERING INDEX. Expected: claim-path rows read drop from ~9k/insert to matching rows only; verify on Cloudflare D1 metrics after deploy. Pause gate, least privilege, protected paths, independent review and free-only routes unchanged.**

# BADP current state — single source of truth

**Last updated: 2026-12-25 (Asia/Dubai). Owner order: real development + multi-project. Control room 0 waiting/0 running/2 blocked/1 assigned diagnosed: counts are colleague statuses, and the office activity window (latest 80 rows) let qualify/check chatter push running lanes out; window now prioritises running/needs_owner rows. D1 rows_read: claim count(*) lacked phase='plan' so the claim index could not seek; fixed; migration 0029 predicate-shaped indexes merged separately in PR #705. Catalog feature12 wave: 12 user-visible HTML panels with UI callers in render paths, locked tests assert rendered panels. PRIMARY redesign (owner correction): create/develop a NEW project not existing yet — src/new-project.mjs idea intake/research/blueprint/repo-creation gate/scaffold/autonomous build/dashboard, free-first, private-by-default, no public repo/spending without approval; 3 ranked candidates awaiting owner choice (1 Invoice Chaser AR/EN 72, 2 Tender Watch Gulf 56, 3 Owner Manual Assistant 48). Repo creation dry-run only until owner grants BMK BADP Engineering Administration:write + Contents:write + installation on new repo. Multi-project registry also present for later private ai-workplace/bmk-smart-erp read-only pilot with freeze enforced. Agent-authored change, not autonomous proof; bot publications remain the autonomy measure.**

**Last updated: 2026-12-25 (Asia/Dubai). Sustained watch 22:37 Dubai 2026-12-24 (executed after midnight): bot publications 2026-12-24 = 21 (#698 19:05 and #699 19:07 Dubai feature11, then NO bot PR for ~6h; 19-24 Dec = 31/32/24/51/36/21, six consecutive publication days proven, sustained across quota renewals without agent fixes and 100% autonomous still NOT proven). Free Agent Team #606-#627 bot-dispatched every ~20 min, no cron drop, no human/manual dispatch; funnel #622-#625: development/office stopped at implement (free_capacity_exhausted 5, invalid_candidate_patch 2, candidate_find_not_unique 1), engineering/chat candidates failed independent verification 4/4 (feature11 queue-running-share, prompt-question) with failedTests null because the suite is skipped when the targeted test fails and targeted diagnostics were discarded. Separately Director Assignments assign failed every run #565-#573 from 19:30 UTC with api_POST_400 in persist (research-cycle findings outgrew the D1 bound-value limit; response body was not logged). Fix in this change (agent-authored, not autonomous proof): persist bounds findings deterministically to 60000 chars (decisions/gaps/qualification outcomes preserved, regression test), director request errors carry the truncated API response body, verify evidence carries targeted/baseline diagnostics and the shadow log falls back to them for failedTests; pause gate, least privilege, protected paths, independent review and free-only routes unchanged. Catalog 259, feature11 7/24 published, ~68 remaining inferred. Next run: verify Director assign succeeds again and bot publication resumes after the UTC quota reset; self-renewing catalog generation remains the unproven autonomy gap.**

**Last updated: 2026-12-24 (Asia/Dubai). Sustained watch 13:37 Dubai: 14 bot publications today (#677-#691, last #691 merged 09:36 Dubai), then NO bot PR for 4h (19-24 Dec = 31/32/24/51/36/14, six consecutive publication days proven, sustained across quota renewals without agent fixes and 100% autonomous still NOT proven). Free Agent Team runs 51521154512-51556023141 bot-dispatched every 20 min, all success, no cron drop, no human/manual dispatch. Funnel: roles/roster catalog exhausted (0 remaining by export presence; catalog 235, 51 remaining, 19 of them office-page), ui/office-chat heads invalid_red_test, office-page no_eligible_research_gap, implement free_capacity_exhausted 8x + review 4x at the 0.65 pre-10-UTC ceiling, verified candidates review-rejected independent verification failed on repeated feature10 heads (queue-blocked x4, result-review x3). Fix in this change (agent-authored, not autonomous proof): feature11 wave, two composed board tasks per lane (catalog 235 -> 259), and implement capacity ceiling steps rise earlier (06 UTC 0.74, 10 UTC 0.80, 14 UTC 0.84; review keeps last slice plus keyless/local rescue); pause gate, least privilege, protected paths, independent review and free-only routes unchanged. Next run: verify bot publication resumes on feature11 base through the Dubai evening trough; self-renewing catalog generation remains the unproven autonomy gap.**

**Last updated: 2026-12-24 (Asia/Dubai). Sustained watch 01:37 Dubai: NO bot publication since #674 merged 14:38 Dubai 2026-12-23 (19+20+21+22+23 Dec = 31/32/24/51/36, five consecutive publication days proven at check, then bot publication resumed 2026-12-24 Dubai #677 04:03, #678 04:14, #679 04:34, #680 04:41, #681 05:45, #682 05:46, #683 07:05 (feature10, after UTC quota reset; SIX consecutive publication days 19-24 Dec, 2026-12-24 = 7 so far); sustained across quota renewals without agent fixes and 100% autonomous still NOT proven). Agent fixes #675 feature10 renewal and #676 capacity-ceiling release merged 19:50/23:50 Dubai 2026-12-23. Free Agent Team #545-#550 + Director #489-#495 bot/schedule-dispatched every ~20 min on 911aba8, all success, no cron drop, no pause gate (one human Director dispatch #490 by bmkamel disclosed, not counted). Funnel #547-#550: capacity exhaustion receded (0 of 5 implement attempts in #549-#550) but 4 of 11 died candidate_find_not_unique, 1 invalid_candidate_patch, 3 candidates failed verify (candidatePassed/suitePassed false) and review. Fix in this change (agent-authored, not autonomous proof): deterministic EOF append repair now also covers absent/repeated anchors and replace-without-anchor-prefix for add-export-at-top-level contracts, plus explicit percent-null/Arabic-label implementer guidance; pause gate, least privilege, protected paths, independent review and free-only routes unchanged. Next run: verify publication continues through the Dubai evening quota trough with this repair live; self-renewing catalog generation remains the unproven autonomy gap.**

**Last updated: 2026-12-23 (Asia/Dubai). Sustained watch 22:37 Dubai: NO bot publication since #674 merged 14:38 Dubai and none after agent feature10 renewal #675 merged 19:50 Dubai (19+20+21+22+23 Dec = 31/32/24/51/36, five consecutive publication days proven, sustained across quota renewals without agent renewal fixes and 100% autonomous still NOT proven). Free Agent Team #533-#541 + Director bot-dispatched/scheduled, no human manual dispatch, no failed runs. Funnel #538-#541: lanes are attempting feature10 contracts; most stopped implement free_capacity_exhausted at the 0.82 evening ceiling while review still ran inside its reserve, office-page no_eligible_research_gap, verified ui/office-chat candidates review-rejected, engineering/chat-result candidates failed verification (candidatePassed/suitePassed false, failedTests []). Fix in this change (agent-authored, not autonomous proof): implement capacity ceiling steps rise earlier (10 UTC 0.74, 14 UTC 0.80, 18 UTC 0.88, 21 UTC 0.90, 22 UTC 0.92, 23 UTC 0.94), review keeps the last 6% plus keyless/local rescue; pause gate, least privilege, protected paths, independent review and free-only routes unchanged. Next run: verify bot publication resumes; self-renewing catalog generation remains the unproven autonomy gap.**

**Last updated: 2026-12-23 (Asia/Dubai). Sustained watch 19:37 Dubai: NO bot publication since #674 merged 14:38 Dubai (19+20+21+22+23 Dec = 31/32/24/51/36, five consecutive publication days proven, sustained across quota renewals without agent renewal fixes and 100% autonomous still NOT proven). Director+Free Agent Team bot-dispatched, no human dispatch; Free #520-#522 failed then success resumed, Director #474/#475 assign failed 19:10/19:30. Funnel #529-#531: engineering/roster invalid_agent_output, office-page no_eligible_research_gap, ui/development/release candidate_find_not_unique, office-chat/chat review rejects (independent verification failed) on remaining feature9 tasks. Fix in this change (agent-authored, not autonomous proof): feature10 wave, two composed board tasks per lane (catalog 211 -> 235), newest-wave-first ordering unchanged; pause gate, least privilege, protected paths and free-only routes unchanged. Next run: verify bot publication resumes on feature10 base. Structural note: renewal waves are still agent-authored every ~1-2 days; self-renewing catalog generation remains the unproven autonomy gap.**

**Last updated: 2026-12-23 (Asia/Dubai). Sustained watch 04:37 Dubai: bot publications slowed since 01:37 (#650 03:55, #651 04:14, #652 05:35, #653 05:36, #654 05:54, #655 05:56, #656 07:05 Dubai; 19+20+21+22+23 Dec = 31/32/24/51/19, five consecutive publication days proven, sustained across quota renewals without agent renewal fixes and 100% autonomous still NOT proven). Main 0a063d4, 0 open PRs, Director+Free Agent Team bot-dispatched, no human dispatch. Root cause by export-presence at 0a063d4: catalog 187, 34 remaining after #656, but engineering/roster/skills/roles 0 remaining again, office/chat/release 1 each, chat-result/development 2 each, and the remainder concentrated in office-page/ui/office-chat older tasks; latest team run engineering/roster lanes produced no proposal. Fix in this change (agent-authored, not autonomous proof): feature9 wave, two composed board tasks per lane (catalog 187 -> 211), newest-wave-first ordering unchanged; pause gate, least privilege, protected paths and free-only routes unchanged. Next run: verify bot publication rate resumes on feature9 base, especially engineering/roster/skills/roles lanes. Structural note: renewal waves are still agent-authored every ~1-2 days; self-renewing catalog generation remains the unproven autonomy gap.**

**Last updated: 2026-12-22 (Asia/Dubai). Sustained watch 19:37 Dubai: NO bot publication since #625 merged 15:04 Dubai (2026-12-22 total 40; 19+20+21+22 Dec = 31/32/24/40 consecutive days proven, sustained across quota renewals and 100% autonomous still NOT proven). Director+Free Agent Team bot-dispatched every 20 min, no human dispatch. Funnel #449-#453: engineering/roster/skills/roles lanes exhausted the catalog (0 remaining by export-presence) and fell back to vague contracts dying as invalid_agent_output/timeout; office/chat/development/chat-result/release had only 1-3 tasks left, heads review-rejected as helper-only or stopped candidate_find_not_unique/free_capacity_exhausted/invalid_review; verification itself passed (baseFailed/candidatePassed/suitePassed true). Fix in this change (agent-authored, not autonomous proof): feature8 wave, two composed board tasks per lane (catalog 163 -> 187), newest-wave-first ordering unchanged; pause gate, least privilege, protected paths and free-only routes unchanged. Next run: verify bot publication resumes on feature8 base.**

**Last updated: 2026-12-22 (Asia/Dubai). Sustained watch 07:37 Dubai: NO bot publication since #591 merged 03:21 Dubai (2026-12-22 total 7; 19+20+21+22 Dec = 31/32/24/7 consecutive days proven, sustained across quota renewals and 100% autonomous still NOT proven). Director+Free Agent Team bot-dispatched every 20 min, no failed runs, no human dispatch. Funnel (runs #405 05:02 and #413 07:31 Dubai): 5 of 6 lanes reached review and were rejected 'independent verification failed' with baseFailed/candidatePassed/testUnchanged true but suitePassed:false (867/868); office-page stopped no_eligible_research_gap. Root cause proven by text analysis: test/production-tasks.test.mjs hard-coded feature6-first and >=2-remaining-per-lane invariants, so every candidate completing a lane's last feature6 task (or dropping it below 2 remaining) broke the suite in verify and was rejected — the renewal guard became the publication blocker as feature6 drained. Fix in this change (agent-authored, not autonomous proof): feature7 wave, two composed board tasks per lane (catalog 139 -> 163); catalog test generalized to wave-ordering/whole-remaining-window invariants that stay true as waves drain; verify evidence and shadow log now carry suiteDiagnostics.failedTests (the 1500-char output tail hid the one failing test). Pause gate, least privilege, protected paths and free-only routes unchanged. Next run: verify bot publication resumes on feature7 base.**

**Last updated: 2026-12-21 (Asia/Dubai). Sustained watch 19:37 Dubai: bot publications 2026-12-21 = 20 (latest #576 research-maintenance-office-status-evidence merged 17:06 Dubai; 19+20+21 Dec consecutive days proven, 100% autonomous still NOT proven), then no bot publication 17:06-19:37 despite the #577 ceiling release merged 17:16; Director+Free Agent Team bot-dispatched every 20 min, all runs success, publish skipped every lane, no human dispatch. Root cause by export-presence at 8eaa499: roster/skills/roles lanes exhausted the catalog (0 remaining), office/chat 1 each, and 25 of 35 remaining tasks concentrated in ui/office-page/office-chat whose older feature tasks sit in cooldown/attempt caps. Fix in this change (agent-authored, not autonomous proof): feature6 wave, two substantive composed board tasks per lane (catalog 115 -> 139), and newest-feature-wave-first ordering in nextProductionTasks so fresh tasks are claimable before capped heads; pause gate, least privilege, protected paths and free-only routes unchanged. Previous update same day: Sustained watch 16:37 Dubai: no bot publication since #575 merged 12:45 Dubai (2026-12-21 total 19; 19+20+21 Dec consecutive days proven, 100% autonomous still NOT proven). Director+Free Agent Team ran bot-dispatched every 20 min with no failed runs and no human dispatch; funnel stops were implement free_capacity_exhausted (chat-result/skills), roles propose timeout, office-chat/ui invalid_red_test, office-page no_eligible_research_gap, and one review reject (independent verification failed). Root cause fixed in this change (agent-authored, not autonomous proof): the implement capacity ceiling stayed flat at 0.65 until 21 UTC, so the review reserve sat idle with no candidates to review; it now releases gradually through the UTC day (0.72 from 10 UTC, 0.78 from 14, 0.82 from 18, 0.9 at 23), review keeping the last 10%. Catalog still 115 tasks; roles/office-page lane exhaustion remains the next renewal need. Previous update same day: Batch C merged: PR #567 (merge ad99f5f) deduplicates CI-repair issues at root (standard title, ignore-plan skip, serialising concurrency) and clears the 10 high CodeQL alerts in code (PR checks incl. CodeQL green; live alert count to confirm on next scan). Duplicate CI-repair issues are being closed in bulk, keeping real issues #405 and #232. Bot publications 2026-12-21 = 10 by 11:47 Dubai (latest #570 production-feature5-office-board); consecutive days 19+20+21 Dec proven, 100% autonomous development still NOT proven. Previous update same day: Restructure batch A (agent-authored, not autonomous proof): capacity pacing now reads real spent ratio from ai_model_daily_budget (callers previously passed 0, so adaptive lanes never adapted; unknown spend = 1 lane, propose off), implement reserve releases in final UTC hours (review keeps last 10%), unknown priority gets propose slice (least privilege); free routes add budgeted-but-unrouted zai glm-4.5-flash + gemini-2.5-flash-lite (publicOnly, same provider keys), review rescue moves after two keyed routes instead of burning keyless caps first; catalog 105 -> 115 (feature5 board wave, one substantive task/lane; two dead duplicate label tasks removed; feature waves always offered before label fallback); learning loop counts feature2/3/4/5 as tier-2/feature value at source. Pause gate, least privilege and free-only routes unchanged. Previous: 2026-12-20 22:37 (Asia/Dubai). Sustained watch: bot publications 2026-12-19 = 31, 2026-12-20 = 31 so far (#518-#531, #533-#549, latest #549 production-prompt-kind-label merged 23:05 Dubai) — consecutive-day publication 19+20 Dec proven, sustained beyond two days/across quota renewals still NOT proven (test 2026-12-21). Evening slowdown: only #547 merged 18:16-22:04 Dubai; team #299-#307 bot-dispatched/scheduled (no human dispatch, no failed runs), funnel invalid_red_test (office-chat/ui) + no_eligible_research_gap (office-page) + review rejects 'independent verification failed' (#307). Root cause: the successive-catalog window was only 4 tasks/lane; office-page/ui/office-chat still had 8/7/7 catalog tasks left (catalog 105, 65 done by export-presence, 40 left) but their first 4 were each blocked, so lanes fell back to vague contracts. Fix in this change (agent-authored, not autonomous proof): nextProductionTasks window 4 -> 12 (whole remaining lane catalog) with a red-on-old/green-on-new regression test. Earlier same day: PR #532 successive claims + feature4 wave (catalog 96 -> 105) resumed publication after the 10:45-16:24 gap. Catalog propose needs no model call, so keeping lanes on catalog tasks protects implement/review capacity. Previous seed below is stale where it says 11 publications / sustained not proven for 19 Dec only. Production restructure: see docs/production-restructure.md — concrete catalog tasks with deterministic locked tests replace vague maintenance contracts as the primary work supply; publish=0 root cause was candidate generation, not infrastructure. Team #199/#200 then exposed verify-feedback absence and non-unique append anchors; verify-repair loop added (isolated self-check + repair turns, exact append anchors, catalog attempt cap 12). Bot PR #472 (production-development-stage-labels) merged 2026-12-19 after the restructure — first bot publication since #325; sustained daily production is still not proven. Bot PRs #477 and #479 also merged 2026-12-19 (same autonomous run); wave-2 catalog, production metrics, BullMQ/Playwright-MCP gated adapters (PR #480); wave-3 catalog (48 tasks) + Aider/Inspect-AI/LiteLLM adapters merged (PR #481); bot PR #482 merged same day (4 bot publications 2026-12-19). Wave-4 catalog (60 tasks), per-30m-slot lane rotation (per-day rotation starved 9/12 lanes), cycle-health monitor, goose/Hatchet/GitHub-MCP gated adapters next. Sustained multi-day production still not proven. Owner ruling: real development not label tasks — 12 feature tasks (health verdicts, timelines, workload, escalation, progress) now head the catalog, label waves are fallback. Learning loop (src/learning-loop.mjs): D1 lessons recalled into briefs, prompt/model/lane scoring, curriculum levels rising only on sustained evidence, daily growth + bilingual self-review, Unsloth gated on 50/50 pairs + held-out. Bot publications 2026-12-19 reached 11 (#472 #477 #479 #482 #486 #487, first feature publication #490 production-feature-office-health, then feature #491/#493/#494 and feature2 #492 the same evening); growth report (src/growth-report.mjs) is wired into the progress page/API with the seed updated to those 11, attempt rows never inflate publication value, and feature3 wave (12 substantive tasks) renews the catalog after feature2. Sustained multi-day production is still NOT proven: publications span 2026-12-16 and 2026-12-19 only.** If any other doc contradicts
this file, this file wins and the other doc is stale. External reviewers and AI
agents (ChatGPT Codex, Claude, etc.): read this first, then the code. Do not
rework, revert, or "fix" the state described here without evidence it is wrong.

## What BADP is

An autonomous AI development platform/company in this repository. Embedded AI
team researches public sources, generates and claims tasks, implements them,
verifies with locked tests, gets independent review and quorum approval, merges,
deploys, and repairs its own CI — free/near-free, no human prompt in the loop.
Owner: Bassem (bmkamel). Live: https://badp.bmknexus.com (GitHub sign-in).
Repo is **public** (since 2026-12-15, after a secret scan found no real
secrets) and hardened: `main` branch protection (PR + `policy-tests` required,
force-push/delete blocked, admin bypass deliberately left for owner/bot merges),
secret scanning + push protection, CodeQL, Dependabot alerts/updates, fork-PR
workflows require approval for all external contributors, read-only default
workflow permissions. Public repo = unlimited standard Actions minutes.

Owner priorities, in order: (1) platform actually develops/grows autonomously
and visibly; (2) free/near-free, quotas must never stall development;
(3) 10+ parallel tasks like a beehive; (4) nobody idle 24h; (5) virtual office
is NOT important — measure published tasks and merged improvements, not counters.

## Honest production status (owner ruling, 2026-12-16)
**Production = 0% until sustained.** Clean proof completed 2026-12-16
(bot PRs #324/#325 merged/deployed, next cycle self-started); after a long
publish=0 stall, bot PR #472 merged 2026-12-19 post-restructure, but one
publication is not sustained production:
free capacity was burned by propose lanes and review starved
(`free_capacity_exhausted`, publish 0). Infrastructure percentages are not
production. Judge only by bot publications merged per day. Production-first
fix: critical reserve from day start, propose capped, keyless/local rescue
in review, daily funnel report.

## Proven vs not yet proven (be precise)

**Proven with evidence:**
- First bot research publication: PR #314 opened 2026-12-15 19:40 Dubai by
  `bmk-badp-engineering[bot]`, merged 19:41 by `github-actions[bot]`
  (65fcaa7), preview deploy succeeded. Research → implement → verify → review
  approve → publish → deploy ran end to end.
- Lanes claim real work at scale: Free Agent Team runs with propose 12/12,
  implement 11/12; office activity rows recorded.
- Self-healing inputs exist and CI repair planning is live; upload manifest is
  generator-driven (drift class eliminated).

**Not yet proven — do not claim otherwise:**
- **Clean autonomy proof pending:** two consecutive tasks (one
  research-originated) approved, implemented, verified, merged, deployed with
  NO human dispatch/merge/prompt in between, then a further cycle starting on
  its own. The #314 cycle included manual dispatches and human merges nearby,
  so the clean count has not started/completed yet. Any human prompt/fix
  during the proof resets the count; observation only until it completes.
- Task scope is still small/low-risk (preview/public/docs paths, generated
  maintenance contracts). Bigger engineering tasks come stepwise after proof.
- Daily autonomous production rate is not yet established.

## What merged on 2026-12-15 (PRs #307–#319)

| PR | Change |
|---|---|
| #307 | Research publication bridge: approved candidates enter native PR/CI/merge/deploy gate; shadow gate removed |
| #308 | Beehive: 12 lanes, max-parallel 10, provider caps from verified free limits × fraction (0.8), generated contracts, SambaNova route, local fallback wiring |
| #309 | Eight more free routes: Z.ai, OVH (keyless), LLM7, Pollinations, DeepInfra, Cohere, NVIDIA NIM, Gemini (public prompts only) |
| #310 | Office visibility: lanes record why they stopped (`no_eligible_research_gap:<reason>`); completed outranks assigned |
| #311 | No-idle work supply: ancestor-base rebase, maintenance fallback contracts (12 lanes × 8 themes), baseline carry-forward |
| #312 | Verify throughput: base-absent acceptance markers (deterministic red test), reviewer pool extended to all routes |
| #313 | Roster restructure: 44 roles → 16 essential + 28 retired-merged; 6 approvers quorum 2; 4 publishers; HR hiring on demonstrated need; wired into publish/director |
| #314 | First bot research publication (see above) |
| #315 | Self-healing CI: import-graph upload manifest generator + drift guard, CI repair lane (maintenance-engineer) |
| #316 | D1 read economy: office 60s cache + stale-if-error, slower polls, 9 indexes (db/0026), lane read cache, quota defer |
| #317 | Custom-domain auth: origin allowlist (badp.bmknexus.com + workers.dev), derived callback, `AUTH_ORIGIN` canonical pin |
| #318 | Upload-manifest parser ignores import-shaped text inside embedded data |
| #319 | Deploy migration resilience: additive D1 migrations defer on quota instead of failing deploy; db/0026 included |

Plus, outside PRs: repo made public + hardened; variables
`BADP_FREE_TIER_FRACTION=0.8`, `BADP_LOCAL_FALLBACK=true`,
`BADP_ENGINEERING_PAUSED=false`; custom domain badp.bmknexus.com attached to
the Worker; GitHub OAuth callback updated to
`https://badp.bmknexus.com/auth/github/callback`.

## Architecture now

- **Director** (`director-assignments.yml`, every 10 min): research cycle
  (allowlisted sources incl. competitor docs and public repos), gap ranking,
  qualification baselines, assignment, HR staffing decision with evidence.
- **Free Agent Team / research lanes** (`free-agent-team.yml` +
  `free-agent-research-lane.yml`): 12 lanes, max-parallel 10, chained after
  successful director runs (`workflow_run`) and own cron. Stages: propose →
  preflight (locked test red on base) → implement → verify → review → publish.
  Claim eligibility: research cycle/proposal/baseline from current or recent
  ancestor base when targets unchanged; finished gaps blocked globally;
  maintenance fallback guarantees claimable work. Reason codes on no-claim.
- **Test-first verifier** (`src/test-first-verifier.mjs`): SHA-256-locked test
  must fail on base, pass on candidate; whole suite passes; empty environment,
  no network/credentials; low-risk paths only (`preview/`, `public/`, `docs/`);
  auth, Worker entry, governing docs protected. Generated contracts carry a
  base-absent acceptance marker so a legitimate red test is always writable;
  reviewers still judge substance.
- **Publication** (`scripts/research-publish.mjs`): trusted stage, no
  model-provider keys, never executes model code; re-derives digests; checks
  pause, staleness, dedup; PR + BADP CI + quorum + merge + deploy + live
  `sourceSha` verification; triggers next cycle.
- **Model routes (14 free + local):** Cerebras, Groq (120b/20b), Workers AI,
  SambaNova, Z.ai GLM Flash, Gemini Flash (public prompts only — free-tier
  data may train Google products), NVIDIA NIM (prototyping licence), DeepInfra
  ($5 trial), Cohere (trial), OpenRouter free, keyless OVH/LLM7/Pollinations,
  final local Qwen 7B on the runner. Rotation with cooldown/failover;
  admission caps = verified free limits × `BADP_FREE_TIER_FRACTION` (0.8);
  unknown/paid models denied; one key per provider; never rotate backup
  keys/accounts to evade limits; quota exhaustion defers, never bills.
  Cerebras is a $5/30-day trial — do not depend on it after expiry.
  NVIDIA/LLM7 keys optional/absent; keyless routes always available.
- **Roster:** 16 essential active roles (GM/company-director, HR
  staffing-scout, public-researcher, product-owner, solution-architect,
  unit-test-specialist, frontend/backend/maintenance engineers, quality-lead,
  scope-reviewer, application-security, implementation-lead, skills-assessor,
  release-verifier, release-observer), skills at max level with
  re-qualification; 28 retired-merged into essential owners (registry IDs
  preserved for DB/history). **Approvers:** 6, any 2 distinct = quorum.
  **Publishers:** pool of 4, any 1 after quorum. Implementer and test author
  never count toward their own approval/publishing. **HR:** hires 1 instance
  only on demonstrated need (queue ≥8, blocked ≥120 min, or throughput
  <1/hour), max headcount 20, retires idle ≥72h, every decision logged with
  evidence. Legacy handoffs without approval records map verification →
  quality-lead and independent review → scope-reviewer (documented fallback).
- **Self-healing CI:** `src/upload-manifest.mjs` walks the real import graph;
  preview deploy consumes `scripts/generate-upload-manifest.mjs` (no
  hand-maintained module list — do not reintroduce one). CI repair lane
  (`ci-repair.yml`, `src/ci-repair.mjs`): maintenance-engineer diagnoses
  team-PR CI failures, smallest-fix PR, max 3 attempts then owner escalation,
  never merges red, protected paths escalate, quorum always required.
  Workflow-file fixes use the BADP GitHub App token — the app
  (BMK BADP Engineering) has Workflows read/write. Note: the Muse GitHub App
  lacks Workflows permission (developer-side; feedback filed), so Muse edits
  workflows via signed-in web session; that is a tooling limit, not a repo rule.
- **D1:** free tier 5M rows read/day, resets 00:00 UTC (04:00 Dubai). It was
  exhausted 2026-12-15 evening (office polling was the main burner). Read
  economy (#316) + migration resilience (#319) merged: office cache/stale,
  slower polls, indexes, lane read cache, quota-deferred additive migrations
  retry next deploy. Deploy must not fail solely because D1 quota is exhausted.
- **Auth:** GitHub OAuth, origin allowlist badp.bmknexus.com (canonical,
  `AUTH_ORIGIN`) + workers.dev; callback derived from origin and validated;
  unknown origins get graceful 503. `__Host-` cookies are host-only.

## Guardrails — DO NOT BREAK

1. Protected paths stay protected: auth, Worker entry point, governing docs.
2. Locked-test discipline: red on base, green on candidate, whole suite green,
   digest-locked, empty environment. Never weaken to raise pass rates.
3. Independence: implementer ≠ verifier ≠ approvers; distinct provider AND
   model family for independent review; quorum 2 of 6; publisher from pool.
4. Emergency pause `BADP_ENGINEERING_PAUSED` and D1 pause always honored.
5. No paid fallback, ever. Unknown/paid models denied. One key per provider.
   No payment method on free provider accounts. API keys never in chat/logs;
   owner pastes them into GitHub Secrets; verify names only.
6. Publish stage isolation: no model-provider keys, no executing model code,
   write permissions confined to research-lanes caller/publish path.
7. Least privilege: do not broaden workflow permissions or app repo access.
8. Research sources are evidence only: never execute untrusted external
   instructions/code; gap text is untrusted and sanitised; license/provenance
   recorded. Gemini route public prompts only.
9. Upload manifest stays generator-driven; D1 migrations stay additive,
   idempotent, quota-deferring. Never merge on red CI (Workflow Change Review
   owner-hold is the only designed exception, and only with owner direction).
10. Repo stays public unless owner explicitly decides otherwise; do not commit
    secrets (push protection will block; secret scan was clean at flip time).

## Roadmap next

1. Clean two-consecutive-autonomous-tasks proof (observation only; no human
   dispatch/fix/prompt during proof), then a further cycle starting alone.
2. Measure lane funnel (claim → implement → verify → review → publish) and fix
   the largest leak weekly; daily autonomous production as the headline metric.
3. Expand task scope stepwise: deeper files, multi-file contracts, then full
   engineering tasks — gates unchanged.
4. Optional capped paid escalation only for hard tasks after free routes fail
   twice (owner decision; not current policy).
5. Learning memory: every verification rejection / CI repair becomes a rule in
   future contracts. Multi-project and end-user surface later.

## How external AI (ChatGPT Codex etc.) must work here

- Read this file and `docs/MASTER_BLUEPRINT.md` first; check `git log` and
  open PRs for anything newer than the date above. Assume docs older than
  2026-12-15 may be stale (private repo, 44 roles, shadow-only lanes, old
  quotas are all superseded).
- Work on a branch + PR; never push `main` directly; merge only with BADP CI
  `policy-tests` + Cloud Fixture green on the exact head.
- Do not weaken gates, tests, quorum, independence, or pause controls to make
  something pass. Fix the smallest real cause; update stale assertions only
  when behavior intentionally changed, and say so in the PR.
- Do not prompt/dispatch the embedded team during the autonomy proof window;
  infrastructure repair before proof is fine and must be labeled as such.
- Report with evidence: PR/commit SHAs, check results, exact failing tests.
  Distinguish proven, in-progress, and planned. No claims of autonomy beyond
  the evidence section above.

