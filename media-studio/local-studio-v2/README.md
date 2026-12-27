# Local AI Studio v2 — RTX 4050 6GB

Best free stack, honest limits. Downloads roughly 12–18GB depending on options.

| Tool | Role | Licence | VRAM truth |
|---|---|---|---|
| LatentSync 1.5 | sharper lips than MuseTalk | Apache-2.0 code, OpenRAIL++ weights; InsightFace detector non-commercial | official min **8GB** inference; 1.6 needs 18GB. On 6GB experimental, short clips, may OOM |
| ComfyUI + Wan2.1 1.3B | generative video | ComfyUI GPL-3.0, Wan Apache-2.0 | official **8.19GB**; on 6GB use 480x480/640x360, 33 frames, fp8, --lowvram, slow |
| LivePortrait | expression/head motion | MIT code/weights; InsightFace models non-commercial, replace before commercial use | fits better, test short |
| rembg birefnet-general-lite | background removal | MIT/MIT (avoid default bria-rmbg: paid commercial) | CPU |
| faster-whisper small | transcription/subtitles AR+EN | MIT | CPU int8 or GPU small |
| Kokoro-82M | English TTS | Apache-2.0 code+weights, no Arabic | CPU/small GPU |
| Piper | Arabic (Jordanian voice) + others | engine GPL-3.0, each voice own licence — check MODEL_CARD before commercial | CPU |

No tool here guarantees Muse/Meta AI generative quality on 6GB. MuseTalk remains the reliable lip-sync fallback; LatentSync/Wan are quality experiments above official VRAM.
