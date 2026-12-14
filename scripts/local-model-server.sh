#!/usr/bin/env bash
# Start the pinned Qwen2.5-Coder 7B GGUF on llama.cpp as the last free route.
# Loopback only, digest-checked weights and engine, no keys, no tools. The
# process stays up for the rest of the job and is cleaned up with it.
set -euo pipefail
repo=$(pwd -P)
profile=qwen-coder-7b
port=${BADP_LOCAL_MODEL_PORT:-18739}
work=${RUNNER_TEMP:-/tmp}/badp-local-model
mkdir -p "$work"
disk=$(df -PB1 "$work" | awk 'NR == 2 {print $4}')
memory=$(awk '/^MemAvailable:/ {print $2}' /proc/meminfo)
config=$(node "$repo/scripts/open-weight-cpu-manifest.mjs" "$profile" "$disk" "$memory")
mapfile -t model <<< "$config"
cd "$work"
curl -fsSL --proto '=https' --proto-redir '=https' --connect-timeout 15 --max-time 90 \
  https://github.com/ggml-org/llama.cpp/releases/download/b6500/llama-b6500-bin-ubuntu-x64.zip -o engine.zip
curl -fsSL --proto '=https' --proto-redir '=https' --connect-timeout 15 --max-time 540 "${model[1]}" -o model.gguf
test "$(stat -c%s model.gguf)" = "${model[3]}"
printf '%s\n' '716803084e565fe779bc2d01ea576c418be141f8fabac97509bc6d7c3cd786b2  engine.zip' "${model[2]}  model.gguf" | sha256sum -c -
unzip -q -o engine.zip -d engine
nohup engine/build/bin/llama-server -m model.gguf --alias "${model[0]}" --host 127.0.0.1 --port "$port" -c 8192 -t 4 -ngl 0 --no-repack >server.log 2>&1 &
for ((i=0;i<120;i++)); do
  if curl -fsS --max-time 2 "http://127.0.0.1:$port/health" >/dev/null 2>&1; then echo "local model ready on 127.0.0.1:$port"; exit 0; fi
  sleep 1
done
tail -20 server.log >&2
exit 1
