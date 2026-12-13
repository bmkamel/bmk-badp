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

## Larger CPU probes

The qualification workflow can separately try the pinned Qwen 7B and gpt-oss 20B checkpoints on standard GitHub-hosted CPU jobs. Enable the optional `additional_models` input on manual dispatch; normal pull requests still only run the small smoke. A low-disk or low-memory job exits before downloading weights. Runtime capacity is a prerequisite, not a guarantee of acceptable latency or output.

On an adequate, trusted private machine from a checked-out revision, `bash scripts/open-weight-cpu-run.sh qwen3-coder-30b` exercises the pinned 30B checkpoint; the same command accepts the other three profile IDs. For 30B plan on a machine with enough free RAM and disk for its roughly 18 GB checkpoint plus runtime overhead. Do not attach that machine as a self-hosted runner to the public repo. Check the pinned weight digest and report for the exact runtime before considering activation.

## Native pilot: Qwen 7B, mobile Send only

The native engineering workflow accepts `native_provider=qwen7b` on a manual main-branch run. An explicitly flagged, trusted push to main can bootstrap the same pilot once. A separate GitHub-hosted CPU job reads public source and generates a patch without hosted model keys or publishing credentials. Its proposal must match the current main revision, run attempt, pinned 7B checkpoint, and unchanged raw source. The existing D1 lease, owner pause, exact authorization, independent tests, matching PR CI, and live Cloudflare revision checks remain mandatory. The local path can handle a hosted daily quota hold without making a hosted provider request. It cannot claim anything other than the single mobile Send contract or overwrite an existing proposal or PR.

The local lane also runs a daily bounded discovery at 04:21 UTC. It chooses the first missing registered change (mobile Send or mobile task-history links), and exits before downloading weights if both already meet acceptance. A trusted main push carrying the one-shot marker `[badp-qwen7b-next]` can start the same gate immediately. It cannot infer arbitrary work from repository text or change any file beyond the registered portal stylesheet.
