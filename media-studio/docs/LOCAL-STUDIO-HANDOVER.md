# Local Video Studio — Handover to ChatGPT (Azozo)

Date: 2026-12-27. Owner decision: hand this project to ChatGPT for direct
execution on the owner's Windows PC (remote access / terminal), because
Muse's paired-device access cannot run a terminal or scripts on that PC.
Muse remains reviewer/judge of results. No personal assets or secrets in
this document or the public repo.

## Owner's quality bar (non-negotiable)

- Videos must look like Muse / Meta AI generated videos: full generative
  quality, natural movement, exact lip sync, correct pronunciation.
- The first MuseTalk lip-sync test was produced but the owner judged it
  **bad** ("النتيجة سيئة"). Do not defend it; do not publish it.
- Locked presenters: male expert (Egyptian, ~50, bald, glasses, light grey
  beard, navy suit, gold tie) 75% of dialogue; mature female co-presenter
  (white hijab, navy suit, modest elegant clothing) 25%. Navy/gold studio,
  interactive background screen they walk to and explain on, virtual-viewer
  questions. Identity must never change.
- Voices: male Voice 1 / Helio, female Voice 3 / Lily. Voice clone rejected.
- Episode 0 complete in English only is the current target (Arabic dialogue
  and pronunciation were judged wrong; leave Arabic aside for now). The
  approved English draft style (65s opening) is the quality reference.
- Real Nexus Cloud ERP screenshots on the screen, never mockups. Approved
  BMK Nexus logo only. Platforms under development / launching soon;
  Nexus Lite free registration opening soon, no date/price/sales promises.
- Nothing published without owner approval of the exact file.

## Verified state on owner's PC (2026-12-27)

- Windows 11 x64, NVIDIA GeForce RTX 4050 Laptop GPU, 6141 MiB VRAM,
  driver 581.83. Free disk ~276 GB.
- Install root: `C:\BMKVideoStudio` (MuseTalk at `C:\BMKVideoStudio\MuseTalk`,
  venv inside it). Scripts folder:
  `C:\Users\Bmkam\OneDrive\Documents\local-video-studio\local-video-studio`
  (install / verify / run-lipsync PowerShell scripts + Arabic guide).
- Verify result: **PASS=19 FAIL=0 WARN=1** (WARN = optional ComfyUI not
  installed). Python 3.10.11, Git 2.56.1, FFmpeg 9.1, PyTorch 2.0.1+cu118,
  CUDA available on the RTX 4050, mmcv/mmdet/mmpose/diffusers/transformers
  import OK, all MuseTalk 1.5 weights present with correct sizes.
- MuseTalk pinned commit `69963839c0cdb66f63a6530c98a329dc3015138b`,
  transformers==4.39.2, diffusers==0.30.2, huggingface-hub==0.30.2,
  numpy==1.23.5, chumpy==0.70 --no-build-isolation,
  pip<25 / setuptools<76 / wheel<0.46.

## MuseTalk test result (produced, rejected)

- Command that worked (nested input path on that PC):

```powershell
powershell -ExecutionPolicy Bypass -File .\run-lipsync.ps1 -Video C:\BMKVideoStudio\input\test1\lipsync-test1\presenter.mp4 -Audio C:\BMKVideoStudio\input\test1\lipsync-test1\voice-en-20s.wav
```

- Settings in run-lipsync.ps1: PATH refreshed from registry/winget dirs,
  explicit `--ffmpeg_path`, `--bbox_shift 0`, `--batch_size 4`,
  `--use_float16`, `--fps 25`; explicit failure if no mp4 produced.
- Output: `C:\BMKVideoStudio\results\20261227-055450\v15\presenter_voice-en-20s.mp4`
  (2.85 MB, 20s). Identity stable, mouth closed during mid silence
  (6.85–8.58s), but speech ends at 14.27s and the mouth keeps moving to
  20s following the base video. Owner judged overall result bad.
- Lesson: lip-sync on a seated base is not the generative quality the
  owner wants. Trim at speech end; never pad with silence.

## Next steps for ChatGPT (in order)

1. Confirm terminal/remote access on the owner's PC with the owner; verify
   GPU/VRAM and the PASS=19 state before changing anything.
2. Route A (local generative): install ComfyUI portable NVIDIA build
   (installer flag `-IncludeComfyUI`, ~2 GB) and evaluate Wan models that
   fit 6 GB VRAM honestly: Wan2.1 small ~8.19 GB (tight/offload),
   Wan2.2 medium needs 24 GB+, large 80 GB+ — do not promise Meta AI
   quality from a 6 GB laptop GPU. Produce a 20-second English sample with
   the locked male presenter for owner judgement before any full episode.
3. Route B (Muse generation): Muse weekly video limit resets
   2026-01-02 15:02 +04; restoration request already filed with Muse team.
   When it returns, Muse generates missing Episode 0 English segments
   (roadmap, standards/audit/control, viewer questions, teaser/farewell)
   in the approved style and joins them to the approved 65s opening.
4. Whichever route: distinct scene per dialogue turn, no repeated scenes
   under full audio, inspect frame by frame (identity, lips incl. silence,
   pronunciation, logo, contacts) before showing the owner.
5. Report in Arabic as VERIFIED / FAILED / PENDING with file paths and
   evidence. Zero spending without explicit owner approval of the amount.
   Never upload personal assets, credentials, or the owner's photo/voice
   to this public repo.

## Related docs in this repo

- `media-studio/docs/AZOZO-LIVE-AVATAR-SPEC.md` (draft PR #712/#715 era)
- `media-studio/docs/OPEN-SOURCE-AVATAR-ENGINES.md` (draft PR #715)
- `media-studio/docs/SERIES-CONCEPT.md` (draft PR #716)
- `media-studio/docs/EP00-V3.md` (draft PR #717)
- `media-studio/docs/OFFICIAL-REFERENCES-INDEX.md` (draft PR #714)
