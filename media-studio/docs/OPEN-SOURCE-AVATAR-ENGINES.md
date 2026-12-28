# Open-Source Avatar Engines — Integration Plan

**Status:** PENDING validation. No engine below is claimed working in this project until a bounded test passes Gate A/B in `AZOZO-LIVE-AVATAR-SPEC.md`.
**Date:** 2026-12-26
**Scope:** `media-studio/` · BMK BADP · private development only. Zero additional cost. No personal likeness assets, voice recordings, credentials or private outputs in this public repository. No merge to `main` and no public broadcast without owner approval.

Target programme: professional TV-style studio, two presenters (male expert 75% of dialogue, female co-presenter 25%), natural movement, walking to an interactive presentation screen, pointing at specific rows, moving to a second studio position, virtual-viewer Q&A segment. A boards-plus-voice render is **not** an acceptable episode.

## Engine matrix

VRAM figures are upstream/README-reported or third-party tested ranges, not measurements from this project; record actuals in each test. Licence = code **and** weights must both be checked before any commercial use; bundled sub-models can carry stricter terms.

| Engine | Role in this project | Licence | Reported VRAM | Real-time? | Decision |
|---|---|---|---|---|---|
| MuseTalk 1.5 (`TMElyralab/MuseTalk`) | Primary lip-sync: re-sync mouth on existing movement reference video (walk-to-screen footage) to approved Arabic/English audio, preserving body motion and studio | MIT code and weights, commercial use stated by upstream; verify bundled models/assets separately | ~4 GB laptop GPU in fp16 per README; ~7.6–8 GB typical tests | Yes, 30 fps+ reported on V100-class | **Adopt first (Gate A)** |
| LatentSync 1.5/1.6 (ByteDance) | Offline quality comparison: sharper mouth (512×512 in 1.6) for recorded episodes where latency does not matter | Apache-2.0 code; OpenRAIL++ weights terms to verify | ~8 GB (1.5), ~18 GB (1.6) | No | Benchmark only if MuseTalk quality fails |
| LivePortrait (`KwaiVGI/LivePortrait`) | Expression/head-motion transfer from a driving performance video onto presenter stills; listening reactions for the silent co-presenter | MIT code; **InsightFace models are non-commercial — replace with a permissive detector (e.g. MediaPipe) before commercial use** | ~4.5 GB reported | Near (12 ms/frame reported) | Adopt for expressions after detector swap is verified |
| EchoMimic V2/V3 (Ant Group) | Half-body animation and gesture generation from audio, candidate for seated discussion segments | Apache-2.0 (verify weights) | ~12 GB (V3 reported) | Moderate | Evaluate after Gate A |
| InfiniteTalk (Wan 2.1 based) | Head+body motion lip-sync for long clips, image or video input; candidate for full-episode renders | Apache-2.0 (verify weights) | Large; measure in test | No | Evaluate for recorded episodes |
| SadTalker (`OpenTalker/SadTalker`) | Photo-to-talking-head fallback only | Apache-2.0 code, **but bundled components carry restrictions (Deep3DFaceReconstruction 3DMM, PIRender, Wav2Lip enhancer)** | ~3.2 GB @256px, ~8.5 GB @512px+GFPGAN reported | No | Caveated: prototype only until every bundled licence is cleared |
| Wav2Lip (`Rudrabha/Wav2Lip`) | — | **Non-commercial (LRS2 weights)** | ~10.7 GB reported | No | **Excluded** from production/commercial path |

No production limits apply to self-hosted open-source engines; the practical limits are GPU availability/session length (Kaggle bounded sessions), render time, and licence compliance — not per-minute fees or watermarks.

## Integration into Azozo studio

- Integration point: `PresenterAdapter` and `SceneController` in the V5 studio (`dist/studio.mjs`). The adapter currently fails safe with `PENDING_NEURAL_RENDERER`; the rejected volume-driven mouth animation must never be re-enabled.
- Renderer contract (from spec): `animate(audio, timing, avatarId, sceneId, gestureCues) -> video frames + timestamps`, using actual audio, never a volume meter.
- Proposed pipeline: approved voice audio (male Voice 1 / female Voice 3, private) → MuseTalk lip-sync over movement reference footage → LivePortrait expression/listening pass for the non-speaking presenter → scene compositor (interactive screen content synchronised with speech, AI disclosure overlay) → supervisor preview with instant stop → only then any platform adapter.
- Two presenter profiles (expert/cohost) stay private assets outside this repo; this repo holds code, contracts, test evidence summaries and licence records only.
- Fallback rule: if the renderer is not validated, output blocks rather than emitting misleading frames.

## Bounded Kaggle GPU test plan (Gate A, then B)

Kaggle is a bounded private research lab, not permanent hosting or a live endpoint. Company account only; stop the session after each batch; save outputs outside `/kaggle/working`; no duplicate GPU jobs.

1. **Gate A — MuseTalk 1.5 first.** Isolated pinned Python/CUDA environment (not the failed local CPU setup, which OOM-killed at 7.8 GB RAM with no GPU). Rights-cleared non-personal reference first, then the approved private avatar.
2. Test material: refined Egyptian Arabic sentences with lip closures on ب/م, a deliberate silent gap, natural sentences; English sample second. Review at normal speed and frame-by-frame: mouth closure, silence settling, drift, warping, flicker, identity preservation, audio/video timing. Reject visible mismatch.
3. Record per run: upstream commit, model/checkpoint, licence of code and weights and bundled models, GPU type, VRAM peak, render wall time, FPS, resolution, errors. Share private result + evidence summary with Azozo via this repo (summary only, no media).
4. **Gate B — genuine interaction.** Previously unseen greeting + accounting question through the studio comment queue/moderation/Q&A; measure comment-to-first-audio/frame latency (median and worst case), interruption and resumption. An offline render is not proof of live function.
5. Only if MuseTalk fails quality: benchmark LatentSync (offline) and InfiniteTalk/EchoMimic (body motion) with the same test material and evidence format. LivePortrait test must include the InsightFace replacement verification.

## Status

- VERIFIED: engine landscape and licences as summarised above from upstream/third-party comparisons checked 2026-12-26; V5 studio foundation tests (34 checks) and fail-safe `PresenterAdapter`.
- FAILED: local MuseTalk on CPU (OOM, exit 137); volume-driven lip movement (rejected); voice clone (rejected by owner).
- PENDING: Gate A Kaggle benchmark, Gate B live-interaction latency, two-presenter movement/walk-to-screen render, Episode 1 final production, owner academic approval of script and AI-disclosure wording.
