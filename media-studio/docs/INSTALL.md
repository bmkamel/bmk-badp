# Deployment and verification

Public source repository; no secret values or generated private footage belong here.

## Docker
See [Docker setup](DOCKER.md) for the Compose commands for the CPU smoke renderer and source checkout.

## CPU smoke (Linux)
Install Python 3.10+ and FFmpeg (with ffprobe and libx264) from the OS package manager. Run:
```sh
python3 scripts/render_smoke.py
```
This renders and decodes a 30 s synthetic vertical MP4. It is a codec test, not a realistic film.

## Source checkout
```sh
python3 scripts/bootstrap.py --profile all
```
Profiles: cpu, gpu, service, all. Reports are in artifacts/upstreams.json, including exact checked-out commit SHAs. A checkout does NOT equal installation of model dependencies, weights, or a working service. Keep vendor/ off Git and review code/licenses before running. Pin reviewed revisions per deployment.

## GPU services
Install ComfyUI and GPU-specific model dependencies using upstream official setup instructions on a dedicated GPU host; download only license-approved weights. Test Wan or Hunyuan first, then character consistency and dialogue. Do not attempt heavyweight checkpoints on GitHub-hosted CPU runners.

## Self-hosted publishing and Android
Postiz, Activepieces and Docker Android each need a persistent host and their upstream documented configuration. Android also requires compatible virtualization/KVM. Use official platform OAuth and approved posting workflows; do not automate artificial engagement. Do not expose admin ports publicly.

## Cost and acceptance
No paid resources without explicit approval. Verify sources, runtime availability, commercial rights, and actual outputs before promoting to a working integration. CI only performs lightweight builds and source discovery, not continuous hosting or GPU inference.
