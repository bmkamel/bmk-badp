# BMK AI Media Studio

An independent, economy-first media production and social publishing platform. No BADP dependency.

## Objectives
- Create original short films, episodic series, and marketing videos in Arabic and English.
- Preserve fictional character identity, voice, and story continuity across episodes.
- Schedule approved content and measure authentic audience growth.
- Prefer open-source tools, free quotas, and licensed media; no paid usage without explicit authorization.

## Proposed integrations (not yet implemented)
| Component | Candidate |
|---|---|
| Image and video workflows | [ComfyUI](https://github.com/Comfy-Org/ComfyUI) |
| Automatic short-video assembly | [MoneyPrinterTurbo](https://github.com/harry0703/MoneyPrinterTurbo) |
| Cinematic generation | [Wan2.2](https://github.com/Wan-Video/Wan2.2), [SkyReels](https://github.com/SkyworkAI/SkyReels-V2) |
| Character continuity | [StoryDiffusion](https://github.com/HVision-NKU/StoryDiffusion) |
| Voice and lip sync | [Chatterbox](https://github.com/resemble-ai/chatterbox), [MuseTalk](https://github.com/TMElyralab/MuseTalk) |
| Editing | [FFmpeg](https://github.com/FFmpeg/FFmpeg), [MoviePy](https://github.com/Zulko/moviepy) |
| Publishing | [Postiz](https://github.com/gitroomhq/postiz-app), approved official APIs |

## Delivery gates
1. Validate dependencies, licenses (including model weights), and compute availability.
2. Produce a playable 30–60 second video with licensed assets, narration, subtitles, and a reproducible manifest.
3. Produce three short episodes with consistent original characters; review visual and audio quality.
4. Publish an approved test video using supported platform workflows; record evidence and analytics.
5. Prove reliable scheduling, retry/idempotency, usage limits, and cost reporting before expanding autonomy.

## Public repository safety
Never commit credentials, personal data, unpublished private footage, access tokens, or model weights without redistribution rights. Use environment variables or secret storage. Restrict CI to least privilege; never execute untrusted pull-request code with publishing credentials. Do not automate artificial engagement or bypass platform limits.

## Status
Repository initialized. Integrations, GPU infrastructure, CI, and end-to-end production are planned, not yet verified.

## العربية
استوديو مستقل لإنتاج الفيديوهات والمسلسلات الأصلية وإدارة المحتوى الرقمي. الأولوية لإثبات إنتاج فيديو حقيقي ثم ثلاث حلقات متناسقة، قبل تفعيل النشر المجدول والتوسع. لا اعتماد على BADP ولا إنفاق دون موافقة.

## Google Cloud GPU pilot

A gated, one-hour Compute Engine GPU pilot is prepared under [deployment/gcp](deployment/gcp/README.md). It does not create resources until explicitly run from an authenticated Cloud Shell with a project ID and confirmation; no cloud resource has been launched from this repository.

## Docker

The current Docker setup packages the FFmpeg smoke renderer and upstream checkout utility; it does not run the AI models or publishing/Android applications. See [Docker setup](docs/DOCKER.md).

## Bootstrap and evidence
- [Full upstream registry (29 requested projects + Activepieces)](config/upstreams.json)
- [Installation and deployment guide](docs/INSTALL.md)
- [Local FFmpeg smoke evidence](docs/local-smoke-evidence.json)
- [Verified initial source checkout](docs/upstream-checkout-evidence.json)
- [GitHub Actions](https://github.com/bmkamel/bmk-ai-media-studio/actions)

FFmpeg rendering passed locally and in CI. Initial 18 source checkouts passed on an ephemeral runner. An expanded registry has been submitted for a new run. Source checkout is not runtime deployment or model inference.
