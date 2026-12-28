# Live Broadcast Thinking Brief — BMK Avatar Programme

For: Claude, Muse (BMK), ChatGPT/Azozo. Owner: Bassem Mahmoud Kamel.
Status: thinking brief, no broadcast approved, no publishing without owner approval.

## Vision
A live experience, not a recorded video: the locked male presenter (expert, 75% of dialogue) and mature female co-presenter (white hijab, navy suit, modest elegant, 25%) greet viewers by name, read selected comments, answer accounting/finance questions naturally, walk to the interactive screen in recorded segments, and interact like a professional TV programme. AI identity disclosed on screen and verbally at start.

## Roles
- Owner: idea, characters, final approval, off-screen supervisor with instant stop.
- Muse (BMK): programme lead, scientific content from official references (IFRS/IPSAS/ISA, Egypt/Saudi/UAE tax), avatar identity/voices, quality gate, accept/reject.
- ChatGPT/Azozo: live technology on the owner's device (RTX 4050, 6GB), comment ingestion, moderation queue, OBS pipeline, renderer integration.
- Claude: independent second reviewer of dialogue, logic, risks before any live test.
- Ollama local: cheap drafts/classification offline; never final scientific answers.

## Architecture
Comment ingestion (platform API/OBS chat) -> moderation filter (profanity, politics, personal data, binding advice, spam) -> supervisor queue (approve/edit/reject) -> grounded answer generation (official references only) -> approved voices (male Helio, female Lily) -> neural lip-sync renderer -> OBS scene (presenters, screen, lower-third, logo) -> stream.
Recorded walking/screen segments are pre-rendered; live layer is greeting, Q&A, reactions. Do not claim a rendered clip is live.

## Latency budget
Target comment-to-voice under 8 seconds: ingestion 1s, moderation 1s, generation 2-3s, TTS 1-2s, lip-sync render streaming, OBS buffer minimal. Measure each stage; if lip-sync cannot stream, use pre-rendered idle/greeting loops plus live voice with honest disclosure, never volume-driven mouth movement.

## Platform eligibility (verify before any test)
- TikTok @bmk.nexus: LIVE not eligible at ~7 followers; saved password rejected, do not retry blindly.
- YouTube @BMKNexus: live requires channel activation/first wait; verify current status.
- Facebook Page bmknexus + Instagram bmknexus.official: linked in Meta portfolio; check live eligibility and account health first.
- X @bmknexus, LinkedIn company page: verify live options.
One platform first, private/unlisted test, then owner judgement.

## Risks
- Employment clearance: owner is a senior government finance official in Ras Al Khaimah. Public face avatar promoting BMK Nexus/Career Simulation, especially IPSAS/government accounting or LIVE, is materially higher risk under RAK HR Law art. 119-120 (conflict suspicion; outside work needs prior written approval). Disclaimer/no income/under-development is NOT clearance. No public live until citizenship, contract type and written approval are confirmed.
- Account safety: Instagram @bmknexus was disabled 2026-12-22. Warm-up rules, one batch/platform/day, health check before/after, freeze on any warning.
- Quality: lip smoothing, jaw exaggeration, Arabic pronunciation, repeated scenes, generated screen text distortion. Screen graphics composited in editing, never generated.
- Scientific: no binding tax/legal advice, no job/certificate/sales promises, platforms under development/launching soon, Lite free registration opening soon only.
- Privacy: no personal data, no secrets, no personal assets in public repo.

## Quality gates (all must pass before public live)
1. Locked presenters/voices, modest female clothing, approved logo, correct contacts/socials.
2. Lip sync follows pronunciation incl. Arabic b/m, mouth settles in silence, no smoothing/jaw exaggeration.
3. Movement and interaction present; camera moves, both presenters stay in frame.
4. Unseen comment answered correctly within latency budget, supervisor stop tested.
5. Moderation refuses politics/personal/binding topics in a live drill.
6. Employment clearance confirmed in writing; platform eligibility verified live.
7. Owner approves the exact private test recording.

## Next thinking questions for Claude + Muse + ChatGPT
- Which single platform first, given eligibility and employment risk?
- Streaming lip-sync engine on 6GB: MuseTalk (rejected quality), LatentSync (8GB official), or hybrid pre-render + live voice?
- Arabic TTS route with correct formal pronunciation at measured pace?
- Supervisor UI: who operates during live, and what is the kill-switch drill?
