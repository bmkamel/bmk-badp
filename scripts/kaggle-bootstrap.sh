#!/usr/bin/env bash
# BADP Kaggle capability bootstrap — measured 2026-12-25, see docs/kaggle-capability-registry.md
# Run inside a private Kaggle session only. No secrets, no private code, nothing published.
set -euo pipefail
lane="${1:-all}"
echo "lane=$lane"
# Local coding AI: llama.cpp (cache the CUDA build) + Qwen3-Coder-30B-A3B Q4_K_M + Aider whole-edit, no-think.
# Memory: BGE-M3 + FAISS/Qdrant/Chroma + Docling/Marker. Audio: faster-whisper + Piper.
# Vision: SDXL-base, SAM, Qwen2.5-VL-3B. Quality: Semgrep, ESLint, Prettier, Playwright, c8.
# Rejected (licence/failure): F5-TTS, XTTS, MusicGen, Wav2Lip, Qwen2.5-Coder-14B+OpenHands/Ollama as tested.
pip install -q aider-chat semgrep faster-whisper piper-tts 2>/dev/null || true
echo "bootstrap skeleton ready; install only the lane you run to protect quota"
