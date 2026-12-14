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

## Evidence-led automatic product improvement

The daily local discovery run first compares the current repository revision with official Lovable documentation, the open-source bolt.diy, OpenHands core, OpenCode, Aider, and Playwright repositories, and MDN. The allowed sources exist to learn specific patterns: preview/workbench, isolated coding, plan/edit separation, repository context, tests, and browser sizing. The report records read-only source fingerprints, a capability comparison, and at most one suggestion for the checked revision. It stores no external source text and grants no permission. No external repository code is installed, copied, or executed.

The first executable benchmark contract covers dynamic viewport height for the private preview with its legacy behavior retained as a fallback. The native local queue requires fresh same-run evidence from the three designated preview sources, then has Qwen propose the rule, runs independent acceptance, requires the company director's decision, and verifies deployment after exact CI. Broader features such as arbitrary interactive application previews remain research-only until an independent verifier is registered. If sources are unavailable, a gap is already closed, or policy checks fail, the benchmark produces no change.

## Director fallback: scoped office evidence query

The Director Assignments workflow defaults to `auto` for manual and scheduled operation. `BADP_DIRECTOR_LOCAL_PROFILE` can override it with `auto`, `off`, `qwen-coder-1.5b` or `qwen-coder-7b`. Automatic mode checks the existing pinned CPU profile requirements on the actual runner before downloading; it prefers Qwen Coder 1.5B for this narrow, one-line task. The first live 7B attempt (run 49401626384) passed checkpoint and server startup checks but exceeded the 120-second inference deadline; 7B remains an explicit option. The task sends only the verified source anchor, limits completion to 192 tokens, and uses a 180-second (1.5B) or 240-second (7B) inference timeout inside the existing 12-minute job cap. These changes are latency optimizations, not evidence of successful live inference. Both profiles remain restricted to the admitted task. The assignment stage checks provider configuration through boolean presence only, not raw provider keys. The local route is considered only if all existing cloud routes are unavailable to the ranking gate, only for the registered director evidence query, and at most one claimed local attempt per database UTC day. It uses the pinned engine/checkpoint, capacity preflight, loopback, read-only GitHub permissions and a separate job without API, deployment or PR credentials. It does not lower QA or release requirements. The proposal is bound to source digest, base, assignment, run, attempt and model digest, then materialized again by the implementation stage. A failed local request cannot become an accepted deterministic patch.

The 1.5B checkpoint is roughly 1.12 GB and 7B roughly 4.68 GB; CPU/RAM/disk and GitHub runner minutes remain real costs. Automatic selection is enabled by default, under the owner's explicit direction, with the existing one-claim-per-UTC-day and 12-minute local-job timeout unchanged. This does not verify or guarantee the account's remaining included minutes or spending cap; the owner must enforce the existing account budget. Set the variable to `off` if included runner capacity is exhausted. No hosted model request is billed on this route. Ollama, gpt-oss and the larger Qwen profile remain qualification-only for this director path. Unit tests use a mock loopback response and do not prove actual model performance. A real model-generated release must be separately verified.


## OpenRouter credential recovery

The director's optional `OPENROUTER_API_KEY_2` secret is used when the primary credential is absent or returns HTTP 401. Both share the same `openrouter-free` provider quota and zero-price checks; each HTTP attempt reserves capacity. No switch on quota exhaustion, rate limiting, policy or billing failures. Only implementation receives secret values, while assignment sees boolean presence. This behavior was merged in #274; live credential validity is not established by fixture tests.
