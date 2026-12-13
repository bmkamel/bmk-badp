#!/usr/bin/env bash
set -euo pipefail
repo=$(pwd -P)
work=$(mktemp -d)
pid=''
cleanup() {
  if [[ -n "$pid" ]]; then kill "$pid" 2>/dev/null || true; wait "$pid" || true; fi
  rm -rf -- "$work"
}
trap cleanup EXIT
cd "$work"
curl -fsSL --proto '=https' --proto-redir '=https' --connect-timeout 15 --max-time 90 \
  https://github.com/ggml-org/llama.cpp/releases/download/b6500/llama-b6500-bin-ubuntu-x64.zip -o engine.zip
curl -fsSL --proto '=https' --proto-redir '=https' --connect-timeout 15 --max-time 220 \
  https://huggingface.co/Qwen/Qwen2.5-Coder-1.5B-Instruct-GGUF/resolve/f86cb2c1fa58255f8052cc32aeede1b7482d4361/qwen2.5-coder-1.5b-instruct-q4_k_m.gguf -o model.gguf
sha256sum -c <<'SHA'
716803084e565fe779bc2d01ea576c418be141f8fabac97509bc6d7c3cd786b2  engine.zip
cc324af070c2ecbfd324a30884d2f951a7ff756aba85cb811a6ec436933bb046  model.gguf
SHA
unzip -q engine.zip -d engine
# No external bind, tools, publishing credentials or model service keys.
engine/build/bin/llama-server -m model.gguf --alias qwen-coder-1.5b-pinned --host 127.0.0.1 --port 18739 -c 2048 -t 4 -ngl 0 >server.log 2>&1 &
pid=$!
ready=false
for ((i=0;i<45;i++)); do
  if ! kill -0 "$pid" 2>/dev/null; then break; fi
  if curl -fsS --max-time 2 http://127.0.0.1:18739/health >/dev/null 2>&1; then ready=true; break; fi
  sleep 1
done
if [[ "$ready" != true ]]; then tail -20 server.log >&2; exit 1; fi
cd "$repo"
node scripts/open-weight-cpu-probe.mjs
