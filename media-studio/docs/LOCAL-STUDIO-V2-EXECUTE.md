# Local Studio v2 — execute on owner's device (for ChatGPT/Azozo)

Owner instruction (2026-12-27): execute this on his Windows device via your remote access, through this repo. BMK/Muse leads avatar/voice and reviews; you execute local installation/settings and report evidence.

## Device facts (verified)
- Windows 11, NVIDIA GeForce RTX 4050 Laptop GPU, 6141 MiB VRAM, driver 581.83.
- Core studio already installed and verified PASS=19 FAIL=0 at `C:\BMKVideoStudio` (Python 3.10, Git, FFmpeg 9.1, MuseTalk 1.5 fp16 batch 4, CUDA OK).
- MuseTalk first sample produced but owner judged it bad: lip smoothing. Do not defend it, do not publish.
- Already on device by ChatGPT: Ollama/Qwen local, Kdenlive, Audacity, OBS, ComfyUI+LivePortrait test, u2netp transparent test, exports/frames+audio. Reuse, do not reinstall blindly.

## Task
1. Copy `media-studio/local-studio-v2/install-v2.ps1` and `verify-v2.ps1` from this branch to the device.
2. Run: `powershell -ExecutionPolicy Bypass -File .\install-v2.ps1` then `.\verify-v2.ps1`. Fix failures yourself; log evidence.
3. Tune for 6GB: LatentSync 1.5 short clips only (official min 8GB, experimental, may OOM); Wan2.1 1.3B 480x480/640x360, 33 frames, fp8, --lowvram (official 8.19GB, slow); LivePortrait short; rembg birefnet-general-lite (not bria-rmbg); faster-whisper small; Kokoro English; Piper Arabic (check voice licence).
4. Produce ONE short sample (<=20s) with locked male presenter + approved English voice, best engine that fits, trim at speech end, no silent tail.
5. Report in this PR / repo: PASS/FAIL per tool, VRAM peak, render time, sample path on device, honest quality vs Muse/Meta AI generative level. No quality promise beyond evidence.
6. No personal assets/secrets in this public repo. No publishing, no spending, no fake engagement. Owner judges the sample.

## Acceptance
Sample with sharper lips than MuseTalk smoothing, identity preserved, lips settle in silence, natural jaw. If LatentSync/Wan OOM on 6GB, say so with log evidence and fall back to MuseTalk settings fp16/batch4/bbox_shift 0.
