#!/usr/bin/env bash
set -euo pipefail
repo=$(pwd -P)
profile=${1:-qwen-coder-1.5b}
work=$(mktemp -d)
pid=''
cleanup() {
  if [[ -n "$pid" ]]; then kill "$pid" 2>/dev/null || true; wait "$pid" || true; fi
  rm -rf -- "$work"
}
trap cleanup EXIT
disk=$(df -PB1 "$work" | awk 'NR == 2 {print $4}')
memory=$(awk '/^MemAvailable:/ {print $2}' /proc/meminfo)
# Automatic mode selects the largest admitted local profile that fits before
# downloading anything. Only the separately authorized director task uses it.
if [[ "$profile" == auto && "${2:-}" == --director-local-proposal ]]; then
  if node "$repo/scripts/open-weight-cpu-manifest.mjs" qwen-coder-7b "$disk" "$memory" >/dev/null 2>&1; then
    profile=qwen-coder-7b
  else
    profile=qwen-coder-1.5b
  fi
fi
config=$(node "$repo/scripts/open-weight-cpu-manifest.mjs" "$profile" "$disk" "$memory")
echo "Selected pinned CPU profile: $profile"
mapfile -t model <<< "$config"
cd "$work"
curl -fsSL --proto '=https' --proto-redir '=https' --connect-timeout 15 --max-time 90 \
  https://github.com/ggml-org/llama.cpp/releases/download/b6500/llama-b6500-bin-ubuntu-x64.zip -o engine.zip
curl -fsSL --proto '=https' --proto-redir '=https' --connect-timeout 15 --max-time 540 \
  "${model[1]}" -o model.gguf
test "$(stat -c%s model.gguf)" = "${model[3]}"
printf '%s\n' '716803084e565fe779bc2d01ea576c418be141f8fabac97509bc6d7c3cd786b2  engine.zip' "${model[2]}  model.gguf" | sha256sum -c -
unzip -q engine.zip -d engine
# No external bind, tools, publishing credentials or model service keys.
extra=()
if [[ "$profile" != qwen-coder-1.5b ]]; then extra+=(--no-repack); fi
engine/build/bin/llama-server -m model.gguf --alias "${model[0]}" --host 127.0.0.1 --port 18739 -c 2048 -t 4 -ngl 0 "${extra[@]}" >server.log 2>&1 &
pid=$!
ready=false
for ((i=0;i<80;i++)); do
  if ! kill -0 "$pid" 2>/dev/null; then break; fi
  if curl -fsS --max-time 2 http://127.0.0.1:18739/health >/dev/null 2>&1; then ready=true; break; fi
  sleep 1
done
if [[ "$ready" != true ]]; then tail -20 server.log >&2; exit 1; fi
cd "$repo"
if [[ "${2:-}" == --director-local-proposal ]]; then
  node scripts/director-local-proposal.mjs "$profile"
elif [[ "${2:-}" == --preview-controls-director ]]; then
  node scripts/preview-controls-director.mjs "$profile"
else
  node scripts/open-weight-cpu-probe.mjs "$profile" "${2:-}"
fi
