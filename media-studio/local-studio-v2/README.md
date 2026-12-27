# Local AI Studio v2 — RTX 4050 6GB

Best free stack, honest limits. Downloads roughly 12–18GB depending on options.

| Tool | Role | Licence | VRAM truth |
|---|---|---|---|
| LatentSync 1.5 | sharper lips than MuseTalk | Apache-2.0 code, OpenRAIL++ weights; InsightFace detector non-commercial | official min **8GB** inference; 1.6 needs 18GB. On 6GB experimental, short clips, may OOM |
| ComfyUI + Wan2.1 1.3B | generative video | ComfyUI GPL-3.0, Wan Apache-2.0 | official **8.19GB**; on 6GB use 480x480/640x360, 33 frames, fp8, --lowvram, slow |
| LivePortrait | expression/head motion | MIT code/weights; InsightFace models non-commercial, replace detector before commercial use | prior local test failed on this device; not validated as working |
| rembg birefnet-general-lite | background removal | MIT/MIT (avoid default bria-rmbg: paid commercial) | CPU |
| faster-whisper small | transcription/subtitles AR+EN | MIT | CPU int8 or GPU small |
| Kokoro-82M | English TTS | Apache-2.0 code+weights, no Arabic | CPU/small GPU |
| Piper | Arabic (Jordanian voice) + others | engine GPL-3.0; tested voice CC BY 4.0 with attribution required | CPU |

## Local v2 execution — 2026-12-27

Sources were pinned to PR head `e3473df5396d25264ca7c2a87a5bcff400fa7004`. The isolated environment was created at `C:\\BMKVideoStudio\\v2\\tools\\.venv`; no existing environment was replaced. The installer’s argument forwarding and the verification script’s Windows UTF-8 input were corrected in the local staged copies. The installer completed with LatentSync, Wan, and LivePortrait explicitly skipped. PowerShell used a temporary Process-scope `RemoteSigned` setting after confirming both policy scopes were Undefined; it was restored to `Undefined` in `finally`. No persistent execution policy was changed and no Bypass was used.

Functional checks used synthetic inputs only; no personal media was included:

| Check | Result | Evidence |
|---|---|---|
| faster-whisper small, CPU | PASS | 1-second synthetic silence; inference 15.8s; model 483,546,902 bytes |
| rembg BiRefNet general-lite, CPU | PASS | synthetic image mask produced, range 0–255; inference 58.7s |
| Kokoro English, CPU | PASS | 2.50-second WAV at 24 kHz; inference 14.2s |
| Piper Jordanian Arabic, CPU | PASS | 13.24-second WAV at 22.05 kHz; voice 63,221,984 bytes; CC BY 4.0 attribution required; inference 6.5s |
| LatentSync, Wan 2.1 1.3B, LivePortrait | SKIPPED | outside this light CPU verification; GPU sample not run |

Total verification runtime was 96.7 seconds after caches were populated. At this first isolated CPU-verification stage, no presenter clip was rendered. It did not measure GPU VRAM, render performance, lip-sync quality, or professional episode quality. The user notes that production lip-sync needs one neutral 10–20-second, 25 fps clip per presenter, fixed camera, closed mouth, natural blinking and slight head motion; portraits alone only support a short static-reference test. Keep that as a separate next step and test with approved local media only.

The generated synthetic artifacts and detailed PASS/SKIPPED JSON report remain on the device under `C:\\BMKVideoStudio\\v2\\qa`; do not add media, weights, or transcripts to this repository. The staged installer SHA-256 was `BABC03812822AE422782406BC33C9DBCE5AC38FA667D4F379803C36F1D2A10DA`; staged verification Python SHA-256 was `BFCAB0A56D5FABFA0734266208D33369954D9D4826DBFE23AC9504680B704127`.

No tool here guarantees Muse/Meta AI generative quality on 6GB. LatentSync and Wan remain quality experiments above official VRAM guidance; skipping them is not a pass.

## Silent-avatar intake check — 2026-12-27

A read-only check of Downloads found a file named `male-avatar-base-silent.mp4` (186 KB). FFmpeg reports H.264, 1280×720, 25 fps, 15.00 seconds, with an AAC stream whose measured mean and peak are both -91.0 dB. This is effectively silent by that measurement. The visual identity, closed-mouth condition, natural blinking, and head motion were not validated in this check.

The expected female filename `female-avatar-base-silent.mp4` was not present in the visible Downloads inventory. Two recent MP4 files have generic names and AAC audio: `image_20261227_150058.mp4` (10.00 s, 1280×720, 24 fps; mean -45.6 dB, peak -30.0 dB) and `image_20261227_150341.mp4` (10.00 s, 1280×720, 24 fps; mean -39.2 dB, peak -24.0 dB). Their mapping to the intended presenters and visual suitability are unconfirmed, and they are not silent by the measured peaks. Do not use them as the female base without identification and review.

The Library materialization attempt returned HTTP 409 because the current Work workspace was unavailable. No files were moved or uploaded. At this intake checkpoint, no new MuseTalk rendering was run because the female source could not be identified and the male visual criteria had not been reviewed. Later, separate local studio-test outputs were found after reconnect; they are described below and do not prove that the interrupted MuseTalk run completed. The user should place both files together in `C:\\Users\\Bmkam\\Downloads\\Avatar-base-silent\\` with the exact names `female-avatar-base-silent.mp4` and `male-avatar-base-silent.mp4`, or put the missing female file there and confirm the male file is the intended one. Then inspect both locally before a short test. No media, frames, audio, or private transcripts were added to this repository.


## Reconnect review — local outputs and PowerShell — 2026-12-27

A read-only inventory after reconnect confirmed two local avatar input clips in `C:\\Users\\Bmkam\\Downloads\\Avatar-base-silent`. Each is H.264, 1280×720, 24 fps, 10 seconds, with mono AAC at 24 kHz. Their measured levels were low but non-zero; they are not technically silent.

The interrupted test target `results/avatar-qa/musetalk-female-ar-20261227-02` was absent, no MuseTalk/FFmpeg inference process was running, and no output for that target was found. The only folder under `results/avatar-qa` was `musetalk-female-ar-20261227-01`, containing a 6-second silent video preflight and a Piper WAV that measured 11.03 seconds. The length guard stopped that first attempt before model inference. The later interrupted attempt's outcome cannot be recovered from these artifacts.

Separately, `results/studio-test-20261227` contains six local MP4s and a before/after PNG. FFprobe verified both final `*-studio-v2.mp4` files as H.264, 1280×720, 25 fps, 225 frames, 9 seconds, with mono AAC audio (male 24 kHz, female 16 kHz). The corresponding input WAVs were also 9 seconds. The `*-studio-lipsync.mp4` files have the same duration and stream formats. One-fps contact sheets sampled across seconds 0–8 show changing mouth shapes and broadly stable presenter framing; the before/after still shows a sharper lower-face texture after refinement, with some softness and visible mouth/teeth artifacts remaining. These observations are visual spot checks only. No full playback or timed phoneme-to-audio comparison was completed, so exact lip-sync accuracy and professional release quality remain unverified.

The local `task.yaml` and scripts identify a compositing step and a DWPose-based face-texture refinement step, but the first-stage model/runtime logs were not found. Therefore these files are not attributed here to a specific inference engine and are not evidence that the disconnected `musetalk-female-ar-...-02` job completed. All clips, stills, waveforms, and personal media remain only on the device and are excluded from this repository.

PowerShell correction: native Windows PowerShell 5.1 returned effective policy `Restricted` with every scope `Undefined`; `Undefined` therefore means the Windows client default applies, not that scripts are permitted. A separate `RemoteSigned` reading came from the Codex-packaged PowerShell 7.7 host and does not establish a persistent Windows PowerShell policy change. No execution-policy setting was changed during this reconnect review.


## Local ASR and frame-level spot check — 2026-12-27

The existing local faster-whisper small model was loaded from disk in CPU int8 mode with `local_files_only=True`; no weights were downloaded. It detected Arabic for the male and female 9-second final clips with language probabilities 0.9983 and 0.9951. Whisper's word-level timestamps place speech through about 8.88 s (male) and 8.84 s (female). Transcript text is intentionally not stored in this repository.

Frame samples were reviewed at 25 fps around utterance starts, word boundaries, and the last frames. The mouth changes through the spoken passages, and both faces are near closed-mouth by the final 8.88–8.96 s samples. This supports only coarse temporal plausibility; Whisper word timings and sparse visual samples cannot prove phoneme-level synchronization. MediaPipe is not installed in either existing local Python environment, so no MediaPipe landmark metric was run.

A clear presentation-quality defect is visible in both presenters: the idle baseline clips and their corresponding lip-sync outputs keep the eyes closed across much of approximately 0.6–2.0 s while speech is already underway. Sampling at roughly 0.12–0.2 s intervals shows eye opening only around 2.1 s. Because the same closed-eye interval is present in the idle baselines, the likely cause is the source/base-avatar footage rather than the lip-sync or face-texture refinement. These clips should not be treated as polished presenter masters until the base footage is replaced or corrected.

The requested external reference benchmark was not found by exact name and size in Downloads or the local project. Official Library materialization returned HTTP 409 (`The current Work workspace is unavailable`), so no reference footage was retrieved. The benchmark comparison remains blocked pending a local copy from the owner.
