# BADP free open-source agent stack (2026-12-19)

Owner direction: keep restructuring, add every free open-source tool that
enables AI agents / an AI team at the highest quality. Honest constraint:
**no tool collection proves quality.** Quality is proven only by sustained
autonomous bot publications merged and deployed. First bot publication after
the restructure: PR #472 (2026-12-19). Sustained production is not yet proven.

Registry + gates live in `src/oss-agent-stack.mjs`, enforced by
`test/oss-agent-stack.test.mjs`. Statuses: **adopt** (integrate now),
**gated** (integrate after the named proof), **reject** (archived, licence,
or duplication — recorded so no agent re-adds it blindly).

## Decisions by layer

| Layer | Adopt now | Gated | Rejected |
|---|---|---|---|
| Orchestration | — (BADP pipeline owns production) | LangGraph pattern, CrewAI, Pydantic AI, MS Agent Framework | AutoGen (archived 2026-11) |
| Coding agents | OpenCode (MIT), OpenHands (MIT) | Aider, goose, Cline | — |
| Memory/RAG | Mem0 (Apache-2.0, self-host), Qdrant | Letta, Chroma, Graphiti, LlamaIndex | hosted memory platforms |
| Evaluation | promptfoo (MIT, CI gate) | DeepEval, Ragas, Inspect AI | — |
| Observability | Langfuse (MIT core, self-host, no ee/) | Opik | Phoenix (Elastic-2.0) |
| Sandbox | gVisor, rootless Podman `--network=none` | E2B self-host, Firecracker | Daytona (core went private) |
| Browser | Playwright + Playwright MCP | Browser Use, Stagehand | Firecrawl (AGPL) |
| Local models | Ollama, llama.cpp | vLLM, SGLang, Unsloth Core (PR #470), Axolotl | Unsloth Studio/CLI embedding (AGPL) |
| Queue | BullMQ (MIT) | Hatchet, Temporal, Trigger.dev | Inngest (SSPL) |
| MCP | GitHub MCP (read-only/toolsets), Playwright MCP | Filesystem/Memory reference servers | archived reference servers |

## Hard gates (all layers)

1. **Licence:** only MIT/Apache-2.0/BSD may be embedded. AGPL/GPL/SSPL/
   Elastic/BUSL never linked into BADP; isolated external use needs owner +
   legal review. Model weights carry their own licence — check per model.
2. **Security:** untrusted model code runs only in sandbox (network none by
   default, no host credentials, resource limits). MCP servers: official
   maintainers only, pinned versions (never `@latest`), read-only by
   default, toolset allowlists; all tool output is untrusted (prompt
   injection). Publish job keeps no model-provider keys.
3. **Cost:** free/self-host only. A tool needing a paid tier, GPU host, or
   new always-on service stays **gated** until production evidence justifies
   it and the owner approves the cap.
4. **Production-first:** one tool per layer in production; duplicates stay
   gated. A tool joins the publish path only with evidenced gates
   (`productionEligible`), and success is measured by bot publications/day,
   funnel publish rate, and reject reasons — never by tool count.

## Integration order (next batches)

1-4. DONE as dependency-free adapters in `src/oss-integrations.mjs`
   (tests `test/oss-integrations.test.mjs`, promptfoo config
   `evals/promptfooconfig.json` + exec provider, deterministic assertions,
   zero judge cost, gate runs inside `node --test` CI): promptfoo gate;
   OpenCode/OpenHands headless sandbox lane (pinned, free/local model only,
   network none, no host credentials, candidate feeds verify/review/publish,
   no self-approval); Langfuse self-host tracing (disabled unless self-host
   configured, hosted cloud refused, secrets redacted); Mem0/Qdrant lesson
   records + offline keyword retrieval fallback. Live service deployment
   (Langfuse/Mem0/Qdrant hosts, coding-agent binaries) stays gated on
   sustained bot publication evidence.
5. BullMQ queue when Actions cron drops measurably stall cycles; Hatchet/
   Temporal only at proven scale.
6. Unsloth specialist fine-tune (PR #470) after sustained publication +
   held-out evaluation beats the routed free model.

## Sources (checked 2026-12-19)

- Orchestration licences/status: output.ai, alicelabs.ai, resources.rework.com
  framework comparisons (LangGraph/CrewAI MIT; AutoGen archived).
- Coding agents: aiwiki.ai, treq.dev (OpenCode/OpenHands MIT, Aider Apache-2.0).
- Evaluation/observability: agentscamp.com, evalshift.dev (promptfoo MIT,
  DeepEval/Ragas Apache-2.0, Langfuse MIT ex-ee, Phoenix Elastic-2.0).
- Memory: superaligned.to, plur.ai (Mem0/Letta/Graphiti Apache-2.0).
- Sandbox/browser: virtualdesktopbrief.com, ia-on-prem.damien.becherini.fr
  (E2B/gVisor/Podman Apache-2.0; Daytona core private; Firecrawl AGPL).
- Queue: shipgarden.com, appstackbuilder.com (BullMQ/Hatchet/Temporal MIT,
  Trigger.dev Apache-2.0, Inngest SSPL).
- Local models: zareef.com toolbox (Ollama/llama.cpp MIT, vLLM/SGLang
  Apache-2.0, Unsloth core Apache-2.0 + AGPL companions).
- MCP: thefrontierwire.com, techloghub.com (GitHub MCP MIT, Playwright MCP
  Apache-2.0, least-privilege guidance).

## Wave 3 (2026-12-19, after PR #480)
Catalog replenished to 48 tasks (wave 3, one per lane, deterministic red
tests verified). Aider joins the sandboxed coding lane as fallback
(Apache-2.0, no auto-commits, candidate only). Inspect AI eval-task builder
(MIT) gates specialist routing on held-out samples. LiteLLM self-host
gateway config (MIT) refuses paid routes by construction. Live hosts remain
gated on sustained bot publication; no quality claim from tool count.
