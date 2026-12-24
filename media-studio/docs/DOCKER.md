# Docker setup

This Docker setup packages the repository's current lightweight tools: the FFmpeg synthetic render smoke and the upstream source checkout script. It does not install or run ComfyUI, Wan, SkyReels, model weights, Postiz, or Android. Those projects have different runtime and GPU/virtualization requirements and are not integrated services yet.

## Requirements

- Docker Engine with the Compose v2 plugin
- Disk space for FFmpeg and, if used, the upstream source checkouts
- Internet access from Docker for source checkout

## Run the FFmpeg smoke

From the repository root:

```sh
docker compose --profile render run --rm render-smoke
```

The container writes `artifacts/smoke.mp4` and `artifacts/smoke.json` to the host folder. The clip is a synthetic test pattern and tone, not an AI-generated episode.

## Check out upstream repositories

```sh
docker compose --profile bootstrap run --rm bootstrap
```

Sources are written to `vendor/` and a checkout report to `artifacts/upstreams.json`. Review each upstream's code, license, model terms, and revision before installing or executing it. The bootstrap operation downloads source code; it does not install model dependencies or weights and does not start those applications.

## GPU workloads

There is no GPU service in this Compose file. ComfyUI and video-generation models need a compatible NVIDIA driver, NVIDIA Container Toolkit, tested CUDA/PyTorch versions, substantial disk space, and license-approved model weights. Add and validate a dedicated GPU deployment after selecting and pinning the exact model/runtime combination. Do not expose model or admin ports publicly without authentication and network controls.

## Security and persistence

The render container drops Linux capabilities and runs read-only except for its temporary directory and mounted artifacts. The bootstrap profile additionally mounts `vendor/` for checkout output. Do not put API keys or private footage in this repository or build context. No credentials are needed for the documented commands.
