# Integration contract

The 29 requested projects are registered as separate upstreams. Never merge third-party Git histories blindly, copy weights into this public repository, or run all dependencies in one virtual environment. Use separate services/processes, pin tested revisions, and track licenses.

## Pipeline
1. **Project and script:** MoneyPrinterTurbo or a user-supplied script prepares shot list and dialogue.
2. **Character references:** FLUX, StoryDiffusion, IP-Adapter, ControlNet; retain original licensed reference assets and versioned prompts.
3. **Shot generation:** ComfyUI workflows use one approved compatible GPU backend (Wan, SkyReels, Hunyuan or LTX); treat these as alternatives, not all mandatory for each render.
4. **Dialogue and sound:** Chatterbox/Piper, MuseTalk/LivePortrait/SadTalker, Whisper for captions, ACE-Step for music; use authorized voices and check licenses.
5. **Editing:** FFmpeg/MoviePy automate rendering; OpenTimelineIO provides an editable timeline; Blender/Kdenlive/Audacity are optional creative tools.
6. **Publishing:** Postiz and official publishing APIs; explicit account authorization, review status, idempotency and audit log. Android, Appium, scrcpy and Playwright are optional platform-specific UI tools, not replacements for authorized API access.

## Common interchange
A project manifest must hold project/episode/scene ID, reference asset IDs and checksums, prompt, model/workflow version, language, shot duration, output paths, license evidence, estimated and actual costs, and approval status. Services pass files through private storage and never embed credentials in manifests.

## Deployment gates
- CPU: reproducible local/CI FFmpeg encode + decode (passed for synthetic fixture).
- GPU: dedicated compatible persistent host, installed dependencies, downloaded licensed weights, real video generation benchmark.
- Voices: test Arabic and English dialogue, captions and lip sync with an original character.
- Services: persistent database/storage, authenticated publishing service, health checks, backups and protected credentials.
- Android: host with compatible virtualization and an interactive emulator smoke test.
- Full acceptance: playable realistic short film, then three consistent episodes; approved publishing and metrics retrieval.
- No claims of production readiness until these gates have evidence.

GitHub-hosted CI is temporary checkout/build infrastructure, not a permanent media studio or an always-on GPU/Android host.
