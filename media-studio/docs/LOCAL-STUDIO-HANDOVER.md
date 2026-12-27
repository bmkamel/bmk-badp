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


## Local production preset and constrained motion test — 2026-12-27

This section records only settings and measurements; no private media, frames,
audio, transcript, model weights, or credentials are committed.

### Verified preset inputs

- RTX 4050 Laptop GPU, 6141 MiB VRAM; Python 3.10.11 and MuseTalk's existing
  PyTorch 2.0.1+cu118 environment (CUDA available). Local FFmpeg reports
  `h264_nvenc`, `hevc_nvenc`, `libx264`, and `aac` encoders. NVENC's
  presence is not proof an export succeeded; an actual short export remains
  unverified.
- Source properties remain 720×1280 at 25 fps. Preserve these dimensions and
  frame rate where the source supports them; do not claim that changing export
  settings creates detail or motion absent from the source.
- Repeatable low-memory starting preset: one GPU model at a time; close/unload
  Ollama before MuseTalk; MuseTalk v1.5, FP16, batch size 1–2, 25 fps, existing
  face crop defaults / extra margin 10; trim picture and paired speech to the
  same content interval and remove trailing silence rather than padding.
  For final mux/export, use H.264 + AAC at source dimensions/rate, and use
  NVENC only after an actual local encode succeeds; otherwise use libx264.
  These are test settings, not a production-quality guarantee.
- Known installed tools from the prior local verification: Kdenlive 26.12.0,
  Audacity 4.0.2 (GUI launch was verified; CLI has a recorded DLL issue),
  OBS Studio 33.0.3, FFmpeg/FFprobe 9.1. No new software or model weights were
  installed in this test.

### LivePortrait status

Three existing attempts did not produce a usable frame: GPU inference failed
at the WarpingNetwork/DenseMotionNetwork Conv3d path with a CUDA OOM despite
about 4.71 GiB reported free before the failing operation; the exact cuDNN
workspace need was not surfaced. One-frame CPU execution exceeded 60 seconds.
A separate one-frame run with cuDNN disabled also OOMed. Do not describe
LivePortrait as compatible or ready on this 6 GiB setup, and do not retry it
without a materially different, verified memory path.

### MuseTalk QA in progress

A short paired window was selected from the local test pair, starting at 8.60 s
and ending at 14.28 s, before the source WAV's trailing 5.70 s silence. The
derived test inputs are equal duration (5.68 s; 142 frames at 25 fps) and are
kept only in the local isolated workbench. First pass completed landmark and
frame extraction but stopped before MP4 generation with a Windows console
encoding error (charmap could not encode U+300C). A single recovery pass is
currently running with process-local UTF-8 output and batch size 1. Status is
pending; no quality or sync conclusion is claimed yet.

In the first pass telemetry, device temperature peaked at 56 °C. GPU memory
peaked at 5885 MiB used / 37 MiB free during model load, later settling at
3581 MiB used during frame inference. This near-capacity peak is a practical
risk on 6 GiB VRAM even though no CUDA OOM occurred on that pass. Device
returned to 0 MiB used after process exit. The logging wrapper's per-process
working-set field was unreliable (4.1 MiB), so it is not reported as a RAM
measurement. No reliable thermal or process-RAM peak is available yet.

A produced file must still be checked with ffprobe and visually against the
source at multiple speech moments; duration/codec agreement alone does not
prove lip synchronization. If the recovery run does not emit a playable MP4,
stop this path and record the failure without another parameter search.


### MuseTalk QA result — completed 2026-12-27

- Recovery completed with MuseTalk v1.5, existing Python 3.10.11 / PyTorch
  2.0.1+cu118 environment, FP16, batch size 1, 25 fps, and local UTF-8
  process output. Runtime from launch through process exit was about 87 s.
  The earlier batch-2 attempt stopped during reporting at a Windows
  `charmap` encoding exception before it wrote an MP4; this was an
  environment/output-encoding issue, not a quality judgement.
- The short matched-content sample was 5.68 s (142 frames) at 720×1280/25 fps.
  FFprobe confirmed the MuseTalk result contained H.264 video and AAC mono
  audio, both exactly 5.680 s. At -45 dB, the selected source speech window
  showed no detected silence segments. This confirms a useful test window,
  not lip-sync correctness.
- Visual source/result review at five points (0.08, 1.00, 2.48, 4.00, and
  5.48 s) found stable identity and framing. At about 2.48 s and 4.00 s the
  source mouth is visibly more open while the generated mouth is mostly
  closed. The result therefore under-articulates at sampled speech moments.
  This limited visual check does not establish exact phoneme sync; no listening
  judgement is claimed. Result is **not approved for professional delivery**.
- Final H.264/AAC export using libx264 succeeded and kept 720×1280, 25 fps,
  and 5.680 s; AAC was resampled to 48 kHz mono. A direct h264_nvenc export
  failed with `Invalid argument` and wrote zero frames. Although FFmpeg lists
  the encoder, NVENC is **not verified usable** on this setup. Use libx264
  until a separate driver/encoder diagnosis is authorized; do not modify the
  driver as part of this workflow.
- During the successful inference, sampled GPU usage peaked at 5885/6141 MiB
  (37 MiB free) around model load; during frame inference it was about
  2979 MiB used. GPU temperature peaked at 63 °C. No CUDA OOM occurred on the
  successful pass. The PowerShell process working-set telemetry was unreliable,
  so peak system RAM use was not measured. Allowing the GPU model to approach
  the VRAM ceiling makes concurrent Ollama/other model use inappropriate.
- The original 20 s media and all derived private clips/frames remain local.
  Nothing personal was added to this PR.

### Production decision / next plan

Keep this as a limited QA result, not the series production engine. For safe
local assembly, use the current source frame size/rate, short speech-aligned
segments, one GPU model at a time, and a CPU libx264/AAC export fallback.
Have a human review the full motion and audio before any release. If Bassem
wants a generative-quality presenter with body motion, first evaluate a
different openly licensed model only after confirming its actual weight
license, required VRAM/RAM, and download size for this 6 GiB GPU; do not return
to the three failed LivePortrait runs or infer that this MuseTalk clip meets
the requested quality bar. No large model was downloaded and no Windows,
driver, BIOS, security, or power settings were changed in this test.
