# Azozo live broadcast — free-first integration decision (2026-12-25)

Status: **local transport proof verified; real-time avatar renderer, public platform access, external relay host and platform comments not verified.** No paid service, public event, account change or external broadcast was performed.

## Architecture

Mobile supervisor / private Azozo portal
→ lesson controller + moderated comment queue
→ grounded answer + speech
→ independently replaceable neural avatar renderer (video frames, PCM audio, timestamps)
→ compositor / encoder (H.264 + AAC, per-destination format/bitrate)
→ direct RTMP(S) output(s) to eligible platforms, with independent failure monitoring.

The renderer and encoder must run on compute that can sustain the requested session. A phone may control the session but is not assumed capable of high-quality neural rendering. Do not put a permanent service in Kaggle or Colab. Keep portable contracts between renderer and encoder: session ID, immutable cue ID, timestamps, audio/video format, frame counts and explicit error/ready/stop. Do not replay unrelated mouth animation when rendering fails. Pause on upstream failure; isolate destination failures.

## Verified local transport tests

FFmpeg 7.1.6, loopback only, generated test bars and silent audio, 640x360 at 25 fps. No user likeness, personal material or platform destination.

- A single real-time source was encoded to H.264/AAC and sent to two separate RTMP receivers simultaneously using FFmpeg tee output. Sender and receivers returned exit code 0. Both receiver files were 992,306 bytes, 7.039 seconds long, H.264 video and AAC audio. Actual sender elapsed 6.79 seconds.
- A second test deliberately made one destination unavailable (connection refused on a local port). The other recipient still received 4.09 seconds. Sender returned exit code 0 using independent failure handling. The error was observed.
- Both tests establish **transport/fan-out and failure isolation only**. No platform access, external-network throughput, 24/7 reliability, neural renderer or viewer comment integration was exercised.

## Free-first routing

| Layer | Preferred path | Constraint |
|---|---|---|
| Web portal/control and moderation | Existing private Site; optionally connected Cloudflare Workers under verified free allowance | Workers are not general-purpose continuous GPU/video encoders. Do not expose credentials to browser. |
| Research GPU | Kaggle T4, Google Colab free, or eligible Hugging Face ZeroGPU for bounded private/non-personal experiments | Resource/queue limits; no permanent hosting on notebooks; no automatic paid usage. Check eligibility and privacy. |
| Private preview / guest connection | Local/direct WebRTC first; optionally Cloudflare Realtime SFU/TURN **only after free-limit and account verification** | Cloudflare documents 1,000 GB/month included, shared SFU/TURN egress then billed; extra services have separate prices. Must maintain conservative usage budget and stop before paid thresholds. This routes media, not synthesizes avatar or provides RTMP to social platforms. |
| Encoder and relay | Open-source FFmpeg / OBS on authorized compute that is actually online for the session | Software free, compute and internet still required; no new subscription; sustained host unverified. Direct RTMP(S) avoids paying for a restreaming subscription when the host and platform access exist. |
| Cloudflare Stream | Do not activate | Separate metered video storage/delivery charges, not a guaranteed zero-cost alternative. |
| Commercial always-on | Later decision only after measured private trial and monetization/business approval | No committed cost or 24/7 claim today. |

## Platform rollout

1. **YouTube first**: verify channel and Live eligibility; encoder integration via official server URL + protected stream key, private/unlisted test with explicit owner approval. Start actual external stream only after all gates and necessary compliance approvals. Official docs: https://support.google.com/youtube/answer/2907883 and https://support.google.com/youtube/answer/16404722 .
2. Facebook: Live eligibility, official Live Producer/Page permissions, RTMP(S), no public event before approval. Official API eligibility: https://developers.facebook.com/docs/graph-api/reference/page/live_videos .
3. LinkedIn: explicit Live eligibility and scheduled event; custom RTMP preview can be tested without clicking Go live. https://www.linkedin.com/help/linkedin/answer/a564446/go-live-using-a-custom-stream-rtmp .
4. Instagram and TikTok: connector disabled until the account's own official Live/encoder eligibility is confirmed; verify vertical output, AI disclosure policy, moderation/official comment access and any platform-specific limits. Do not scrape or bypass access.
 
Direct RTMP is one-way media delivery. Comments require separate documented platform endpoints/permissions and an authenticated normalized queue; a stream key alone does not grant comment access. No assumption that every platform allows automated AI avatar interaction or monetization.

## Acceptance gates
- Neural Arabic render passes visual QA, then measurement with a previously unseen comment.
- Private source + encoder: at least 30 minutes, timestamp drift and dropped frames logged, health/timeout; no unrelated filler video.
- Connect one eligible destination only after approval, verify a private or preview-only transmission, stop, then verify official comment ingestion and moderation permissions.
- Multi-destination: horizontal/vertical outputs, fail each destination independently, ensure renderer failure triggers a controlled pause/stop; emergency supervisor stop. Verify real upload capacity with a realistic load. No public launch until owner consent and all employment/regulatory approvals.
- Usage caps, credentials server-side, logs without keys or private transcripts; fail closed when free allocation is exhausted. No automatic paid fallback or secret in public repository.

## Sources (official)
- FFmpeg tee muxer: https://ffmpeg.org/ffmpeg-formats.html#tee-1
- OBS: https://obsproject.com/
- Cloudflare Realtime pricing: https://developers.cloudflare.com/realtime/sfu/platform/pricing/
- Cloudflare Stream pricing: https://developers.cloudflare.com/stream/pricing/
- Colab FAQ: https://research.google.com/colaboratory/faq.html
- Hugging Face ZeroGPU: https://huggingface.co/docs/hub/spaces-zerogpu

## Next engineering milestone
Attach the verified neural renderer to V5 PresenterAdapter (rather than burning more notebook resources prematurely), then add a bounded private stream session to an approved runtime with exact duration, explicit pause/stop, transport health and no outward destination by default.
