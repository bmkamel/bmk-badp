# Open-weight model qualification in BADP

The four profile IDs are wired to the same local Ollama adapter and separate qualification contracts. None are enabled in the production engineering queue by this change. No cloud model tags, proxy URL, API key, spend, PR token, or deployment permission are part of this lane.

| Profile ID | Approved test task | Where to test |
| --- | --- | --- |
| `qwen-coder-1.5b` | Select bounded mobile UI values; existing BADP code constructs and validates one CSS edit | Real CPU job uses pinned GGUF and llama.cpp; the Ollama profile also supports the same fixture |
| `qwen-coder-7b` | Generate one raw patch; the native verifier independently accepts or rejects | Private runner with sufficient memory; run this next |
| `gpt-oss-20b` | Review one good and one bad sample; no code changes or deploy authority | Private runner with enough memory for the weights plus runtime |
| `qwen3-coder-30b` | Generate a raw patch against the initial bounded contract; wider scopes require separate verifiers | Private runner with enough memory for the weights plus runtime |

For each Ollama trial, install its **local** tag, disable Ollama cloud features and bind to loopback only. Record the installed digest from `/api/tags` after verifying the trusted model download. Then run `BADP_OPEN_MODEL_DIGEST=<64-hex-digest> node scripts/qualify-open-weight-model.mjs <profile-id>`. BADP checks the existing model and refuses changed or remotely mapped tags; it never pulls automatically. Only synthetic QA fixture input is sent. A positive report proves the bounded task on that model/digest, not production authorization. Never make the local endpoint public or attach production credentials to a qualification runner.

The public GitHub workflow verifies a tiny pinned checkpoint with no hosted model request and no paid provider. The larger weights are not automatically downloaded on every CI run. Keep the hosted free providers as separate production routes until each local profile has adequate runtime capacity and the native engineering approval gate admits its exact task and release provenance.
