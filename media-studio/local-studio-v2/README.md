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

Total verification runtime was 96.7 seconds after caches were populated. This did not measure GPU VRAM, render performance, lip-sync quality, or professional episode quality. No presenter clip was rendered. The user notes that production lip-sync needs one neutral 10–20-second, 25 fps clip per presenter, fixed camera, closed mouth, natural blinking and slight head motion; portraits alone only support a short static-reference test. Keep that as a separate next step and test with approved local media only.

The generated synthetic artifacts and detailed PASS/SKIPPED JSON report remain on the device under `C:\\BMKVideoStudio\\v2\\qa`; do not add media, weights, or transcripts to this repository. The staged installer SHA-256 was `BABC03812822AE422782406BC33C9DBCE5AC38FA667D4F379803C36F1D2A10DA`; staged verification Python SHA-256 was `BFCAB0A56D5FABFA0734266208D33369954D9D4826DBFE23AC9504680B704127`.

No tool here guarantees Muse/Meta AI generative quality on 6GB. LatentSync and Wan remain quality experiments above official VRAM guidance; skipping them is not a pass.
