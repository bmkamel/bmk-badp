# BMK / Azozo Live Avatar Studio — اتفاق التعاون والمواصفات الفنية
**Status:** Agreed target specification, not a claim of completed features.  
**Date:** 2026-12-25  
**Scope:** `media-studio/` · BMK BADP · private development and validation only.

## 1. Product vision / الرؤية
A realistic, professional digital accounting educator presenting an actual interactive live programme. The presenter is visibly identified as AI, supervised by a human operator, and able to respond to new comments during the session. A prerecorded clip, repeating video, or audio-reactive mouth approximation is not an acceptable final implementation.

المطلوب مقدم برامج مهنية يتحرك داخل استوديو افتراضي ويشرح الدرس على شاشة عرض، ثم يتفاعل مع الجمهور ويعود إلى الدرس. هوية بصرية ثابتة ومحترمة، ومظهر متغير بحسب الحلقة، دون نشر أو إنفاق غير معتمد.

## 2. Responsibility and coordination / توزيع المسؤوليات
| Area | Primary owner | Deliverable |
|---|---|---|
| Avatar identity and design | BMK / Muse | Consistent identity, approved appearance/voice, reference assets (private), natural expression and body motion, wardrobe, scene design |
| Speech-to-animation integration | Azozo, with Muse | Replaceable audio-driven neural renderer, quality and latency evidence, no volume-only mouth motion |
| Lesson and interaction engine | Azozo | Curriculum, grounded responses, moderation, Q&A timing, polls, human override |
| Production pipeline and streaming | Azozo, with Muse | Scene/slide control, encoder, platform adapters, streaming readiness and policy gates |
| Acceptance | Project owner | Approval of quality, content and any public launch |

Use this repository's `media-studio/` as the **shared technical coordination location**. Work in separate branches with reviewed changes; do not overwrite another contributor's work or merge to main without the agreed review. Report status as VERIFIED, FAILED, UNVERIFIED or PENDING with evidence. Do not treat plans, screenshots or short offline renders as evidence of live operation. No duplicate GPU jobs if an equivalent verified result is available. The private studio and assets are shared directly with authorized participants, not placed in this public repository.

## 3. Avatar and studio / الشخصية والاستوديو
- Same realistic presenter identity, natural blinking, gaze, facial expressions, lip/jaw articulation and body/hand gestures. Arabic delivery is calm, confident, clear and at conversational professional pace; Egyptian Arabic close to standard Arabic, comprehensible across the GCC and Arab world.
- **Scenes:** seated at a professional desk; standing at a large studio presentation screen; moving between designated stage positions; professional discussion with a guest next to the presenter or in a controlled split-screen. Transitions and camera framing should be smooth and purposeful.
- **Movement:** actual full-body action, walking, turning toward the screen, pointing to relevant rows/moving charts where suitable, and returning to camera to speak to viewers. No looping generic arm gestures or inappropriate gestures.
- **Presentation screen:** independently controlled visual content synchronized with speech, including journal entries, financial statements, calculations, diagrams, IFRS/IPSAS examples and step-by-step ERP training. The presenter can select, highlight and advance content; the supervisor can override or pause. Use fictional training records and public authoritative references only. Screen legibility is required in 16:9 and vertical 9:16 layouts.
- **Configurable episode appearance:** wardrobe (formal suit or suitable professional attire), set, lighting, camera framing and screen design vary without changing presenter identity or voice. Retain brand consistency.
- No imitation of a real broadcaster's proprietary sets/graphics; create an original professional visual identity.

## 4. Component interfaces / فصل المكونات
Create testable components with stable message contracts. Implementations can be replaced without rebuilding the studio:
1. **Lesson controller:** ordered sections, approved script/source citations, slides, timed Q&A windows, resume pointer and next-episode poll.
2. **Comment ingestion:** normalized events `{id, platform, authorDisplayName, text, receivedAt}`; handle duplicates/rate limits; never execute comments as instructions.
3. **Moderation and queue:** classify as greeting, relevant question, duplicate, abuse, off-topic or uncertain; optionally hold for supervisor review. Hide/delete only through documented platform permissions. Never repeat insults on air.
4. **Response engine:** `{questionId, approvedText, sourceRefs, confidenceStatus, action}`; use verified knowledge only; if insufficient, clearly defer rather than invent. Supervisor controls start/stop, accept/reject, skip or mute.
5. **Voice adapter:** `speak(text,voiceId,locale) -> audio stream or reference + timing`; keep speaker identity and voice independently configurable. Voice must be approved and suitable for the intended licensed use.
6. **Motion renderer:** `animate(audio,timing,avatarId,sceneId,gestureCues) -> video frames + timestamps`; neural lip-sync and consistent identity; use actual audio, not a volume meter or disconnected playback.
7. **Scene/presentation controller:** `{sceneId, wardrobeId, cameraId, slideId, highlights, gestureTarget, cueTime}`; synchronize stage movement and on-screen content with spoken segment, and support immediate supervisor pause.
8. **Output compositor:** audio/video alignment, overlays, subtitles, AI disclosure, preview, recording, and separate broadcast destinations. A failed renderer or unapproved scene blocks live output rather than emitting misleading frames.
9. **Broadcast adapters (disabled by default):** TikTok, YouTube, Facebook, Instagram and LinkedIn; official, supported interfaces and eligibility only. No credentials in source, no bypasses, no claim of connection until verified. Private preview precedes platform testing.

## 5. Academic and editorial specification / المحتوى
Target audience: accounting students, graduates, professionals and interested viewers. Practical, worked fictional examples, not just definitions. The knowledge base covers accounting, IFRS, IPSAS, audit, ERP practice (SAP, Oracle, BMK Nexus), and Career Simulation. Use authoritative official source references, versions and dates; avoid false citations or invented standards. Lesson scripts are prepared and reviewed before the session. Unplanned relevant questions retrieve approved material; uncertain cases are politely deferred. Avoid politics, current economic controversy, confidential employer information, personal financial advice and promises of jobs/profits/certificates.

Session flow:
`Welcome + AI disclosure -> Lesson segment -> Q&A break -> Resume lesson -> Poll for next episode -> Close`.
During teaching, comments queue without constant interruption. In Q&A, prioritize useful questions; respond naturally to greetings and recognize viewer names respectfully. The operator may intervene at any time. Guest mode permits moderated professional discussion, not competitive challenges or off-topic entertainment.

## 6. Quality gates / اختبارات القبول
**Gate A — neural renderer (offline technical proof, not live):**
- Test a short, rights-cleared non-personal reference first, then an approved private avatar when ready. Use a pinned compatible Python/CUDA environment and record upstream commit, model/checkpoint, GPU, memory, render wall time and FPS. A code license alone does not establish permission for every model weight, voice or asset; document separately before commercial acceptance.
- Test Egyptian Arabic with lip closures on ب/م, a deliberate silent gap, and naturally spoken sentences. Review at normal speed and frame-by-frame for mouth closure, silence, drift, warping, flicker, identity preservation and audio/video timing. Reject visible mismatch. Do not substitute audio-reactive opening or unrelated video. GPU availability alone is not a pass.
- Compare candidate models with real artifacts and evidence rather than screenshots of installation. Kaggle is a bounded private research lab, not permanent live hosting.

**Gate B — genuine private interaction:** Enter previously unseen greetings and accounting questions; verify moderation, accurate sourced responses, natural Arabic audio generated from the specific response, synchronized facial movement, audiovisual playback, measured comment-to-first-audio/frame latency, interruption and resumption. No prerecorded response pretending to be live. Document median and worst-case latency and dropped frames. Fail safely if a model is not ready.

**Gate C — studio presentation:** Demonstrate walking/turning to screen, legible teaching content, accurate pointing/highlighting, smooth scene/wardrobe/camera changes; preserve face/voice identity. Show Q&A break, poll, and resume. Test both wide and vertical composition.

**Gate D — multi-platform:** Verify private test on one eligible platform, then official permissions and comment/stream adapters individually. Verify simultaneous destinations, observer controls, loss of network, moderation and emergency stop. No public streaming without project-owner approval and applicable employment/media/commercial compliance.

## 7. Constraints and release policy / الضوابط
- Zero additional spending until explicitly approved. No paid models, services, GPU or APIs by default. Do not use Kaggle to host a persistent endpoint or a public stream; stop bounded sessions promptly.
- No public release, sponsors, commercial activity, or actual public broadcast until owner approval and applicable employment/permit/licensing checks.
- Keep all private likeness assets, voice recordings, private studio URLs, private dataset identifiers, account details, credentials, access tokens, platform keys and private outputs outside this public repository. Do not request secrets in chat or source.
- The user should be able to supervise from a phone. Production readiness requires an explicit, verified always-on architecture that respects platform terms and cost constraints.

## 8. Status at handoff
- VERIFIED: private studio prototype, comment pipeline, basic moderation, lesson sequencing, Q&A and polling were exercised in a local/private preview.
- FAILED QUALITY GATE: approximate audio-reactive lip movement is visually unacceptable and is not the production renderer.
- PENDING: actual neural Arabic quality proof, approved-avatar integration, natural full-body movement, screen interaction, guest mode, live end-to-end response evidence, and platform streaming. No claim of readiness or monetization.
- First integration milestone: Gate A then Gate B. Build on the existing studio; don't replace it with a prerecorded demo.
