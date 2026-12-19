// BADP free open-source agent stack registry.
// Production-first: a tool is adopted only if it serves autonomous
// publication (propose -> implement -> verify -> review -> publish).
// Licence gate: only permissive licences may be embedded in the product.
// Copyleft/source-available tools may run only as isolated external
// processes after owner/legal review, never linked into BADP code.

export const PERMISSIVE_LICENCES = Object.freeze(['MIT', 'Apache-2.0', 'BSD-3-Clause', 'BSD-2-Clause']);
export const ISOLATED_ONLY_LICENCES = Object.freeze(['AGPL-3.0', 'GPL-3.0', 'SSPL-1.0', 'Elastic-2.0', 'BUSL-1.1']);
export const CATEGORIES = Object.freeze([
  'orchestration', 'coding-agent', 'memory-rag', 'evaluation',
  'observability', 'sandbox', 'browser', 'local-models', 'queue', 'mcp',
]);

const tool = (id, name, category, licence, status, role, gates) =>
  Object.freeze({ id, name, category, licence, status, role, gates: Object.freeze(gates) });

// status: adopt = integrate now, gated = integrate after named proof,
// reject = do not use (archived, licence, or duplication).
export const OSS_AGENT_STACK = Object.freeze([
  // Orchestration: BADP already owns its pipeline; LangGraph pattern
  // (checkpointed state machine) is the reference, not a rewrite.
  tool('langgraph', 'LangGraph', 'orchestration', 'MIT', 'gated', 'Checkpointed graph state for long multi-step tasks', ['adopt only if a task outgrows the current pipeline; no rewrite']),
  tool('crewai', 'CrewAI', 'orchestration', 'MIT', 'gated', 'Role-based crew prototyping', ['prototype lane only; production stays on BADP pipeline']),
  tool('autogen', 'AutoGen', 'orchestration', 'MIT', 'reject', 'Archived by Microsoft 2026-11; successor is Microsoft Agent Framework', ['archived: no security fixes']),
  tool('microsoft-agent-framework', 'Microsoft Agent Framework', 'orchestration', 'MIT', 'gated', 'AutoGen/Semantic Kernel successor', ['evaluate only for .NET/Azure needs']),
  tool('pydantic-ai', 'Pydantic AI', 'orchestration', 'MIT', 'gated', 'Typed, validated agent outputs (Python)', ['use for schema-validated specialist agents']),

  // Coding agents: run headless in sandbox against free/local models.
  tool('opencode', 'OpenCode', 'coding-agent', 'MIT', 'adopt', 'Provider-agnostic terminal coding agent, local models', ['sandboxed', 'pinned version', 'free/local model routes only']),
  tool('openhands', 'OpenHands', 'coding-agent', 'MIT', 'adopt', 'Self-hosted sandboxed autonomous coding agent + SDK', ['Docker sandbox', 'no host credentials', 'pinned image digest']),
  tool('aider', 'Aider', 'coding-agent', 'Apache-2.0', 'gated', 'Git-native pair programming, repo map', ['slow maintenance since 2026-05; fallback only']),
  tool('goose', 'goose', 'coding-agent', 'Apache-2.0', 'gated', 'General agent with MCP extensions, foundation-governed', ['MCP allowlist only']),
  tool('cline', 'Cline', 'coding-agent', 'Apache-2.0', 'gated', 'IDE agent with human approval per edit', ['human-supervised lane only, not autonomous publish']),

  // Memory / RAG
  tool('mem0', 'Mem0', 'memory-rag', 'Apache-2.0', 'adopt', 'Agent memory layer, self-hosted, pluggable vector store', ['self-host only', 'free embedder', 'no hosted platform']),
  tool('letta', 'Letta', 'memory-rag', 'Apache-2.0', 'gated', 'Stateful agents managing own memory tiers', ['evaluate vs Mem0 on held-out recall']),
  tool('qdrant', 'Qdrant', 'memory-rag', 'Apache-2.0', 'adopt', 'Vector database for RAG/memory', ['self-host', 'snapshot backups']),
  tool('chroma', 'Chroma', 'memory-rag', 'Apache-2.0', 'gated', 'Embedded vector store for small lanes', ['small-scale only']),
  tool('graphiti', 'Graphiti', 'memory-rag', 'Apache-2.0', 'gated', 'Temporal knowledge graph memory', ['needs graph DB operations budget']),
  tool('llamaindex', 'LlamaIndex', 'memory-rag', 'MIT', 'gated', 'RAG indexing/retrieval workflows', ['ingest only trusted, licence-checked corpora']),

  // Evaluation: gate merges, compare prompts/models on BADP data.
  tool('promptfoo', 'promptfoo', 'evaluation', 'MIT', 'adopt', 'Prompt/model eval + red-teaming in CI, fails build on assertion failure', ['deterministic assertions first', 'judge cost capped']),
  tool('deepeval', 'DeepEval', 'evaluation', 'Apache-2.0', 'gated', 'Pytest-style LLM metrics', ['Python lane only']),
  tool('ragas', 'Ragas', 'evaluation', 'Apache-2.0', 'gated', 'RAG faithfulness/recall metrics', ['only with a live RAG lane']),
  tool('inspect-ai', 'Inspect AI', 'evaluation', 'MIT', 'gated', 'Sandboxed agent benchmarks with error bars', ['benchmark specialist models before routing']),

  // Observability
  tool('langfuse', 'Langfuse', 'observability', 'MIT', 'adopt', 'Self-hosted tracing, datasets, evals (ee folders excluded)', ['self-host', 'never copy ee/ code', 'redact secrets in traces']),
  tool('opik', 'Opik', 'observability', 'Apache-2.0', 'gated', 'Fully Apache-2.0 tracing/eval alternative', ['choose one platform; no duplication']),
  tool('phoenix', 'Arize Phoenix', 'observability', 'Elastic-2.0', 'reject', 'Observability under Elastic License 2.0', ['not permissive; do not embed']),

  // Sandbox: untrusted model code never runs on the host.
  tool('e2b', 'E2B (self-hosted runtime)', 'sandbox', 'Apache-2.0', 'gated', 'Firecracker microVM sandbox API', ['self-host only', 'KVM host required', 'egress firewall']),
  tool('firecracker', 'Firecracker', 'sandbox', 'Apache-2.0', 'gated', 'MicroVM isolation primitive', ['low-level; policy is ours to build']),
  tool('gvisor', 'gVisor', 'sandbox', 'Apache-2.0', 'adopt', 'User-space kernel sandbox for containers', ['network none by default']),
  tool('podman-rootless', 'Rootless Podman', 'sandbox', 'Apache-2.0', 'adopt', 'Rootless containers, --network=none', ['no host mounts', 'resource limits']),
  tool('daytona', 'Daytona', 'sandbox', 'Apache-2.0', 'reject', 'Core development moved to private codebase (2026-12)', ['archived core; do not build on it']),

  // Browser
  tool('playwright', 'Playwright', 'browser', 'Apache-2.0', 'adopt', 'Browser automation + MCP server', ['isolated profile', 'allowed origins', 'inside sandbox; not a security boundary']),
  tool('browser-use', 'Browser Use', 'browser', 'MIT', 'gated', 'LLM-driven web agent library', ['telemetry off', 'local/free model', 'sandboxed browser']),
  tool('stagehand', 'Stagehand', 'browser', 'MIT', 'gated', 'Natural-language browser actions on Playwright', ['self-host; no hosted browserbase dependency']),
  tool('firecrawl', 'Firecrawl', 'browser', 'AGPL-3.0', 'reject', 'Crawling under AGPL with unauthenticated default API', ['copyleft + security history; do not embed']),

  // Local models / fine-tuning
  tool('ollama', 'Ollama', 'local-models', 'MIT', 'adopt', 'Local model serving, OpenAI-compatible API', ['model licence checked per model']),
  tool('llama-cpp', 'llama.cpp', 'local-models', 'MIT', 'adopt', 'GGUF inference engine, CPU/GPU', ['pinned build']),
  tool('vllm', 'vLLM', 'local-models', 'Apache-2.0', 'gated', 'High-throughput GPU serving', ['only with real GPU capacity']),
  tool('sglang', 'SGLang', 'local-models', 'Apache-2.0', 'gated', 'Structured-output serving, multi-turn cache', ['only with real GPU capacity']),
  tool('unsloth-core', 'Unsloth Core', 'local-models', 'Apache-2.0', 'gated', 'LoRA/QLoRA fine-tuning, GGUF export (PR #470 lane)', ['core only; Studio/CLI AGPL never embedded', 'held-out eval before routing', 'base-model licence governs weights']),
  tool('axolotl', 'Axolotl', 'local-models', 'Apache-2.0', 'gated', 'YAML-driven fine-tuning alternative', ['compare vs Unsloth on same dataset']),

  // Queue / durable execution
  tool('hatchet', 'Hatchet', 'queue', 'MIT', 'gated', 'Postgres-backed durable workflows, self-host', ['adopt when Actions cron drops become the bottleneck']),
  tool('temporal', 'Temporal', 'queue', 'MIT', 'gated', 'Durable execution standard', ['heaviest to operate; only at proven scale']),
  tool('bullmq', 'BullMQ', 'queue', 'MIT', 'adopt', 'Redis job queue with retries/rate limits', ['self-host Redis', 'idempotent jobs']),
  tool('trigger-dev', 'Trigger.dev', 'queue', 'Apache-2.0', 'gated', 'Self-hostable background jobs platform', ['choose one queue platform']),
  tool('inngest', 'Inngest', 'queue', 'SSPL-1.0', 'reject', 'Source-available server licence', ['not permissive; do not embed']),

  // MCP: official servers only, least privilege.
  tool('github-mcp', 'GitHub MCP Server', 'mcp', 'MIT', 'adopt', 'Official GitHub tools for agents', ['read-only by default', 'toolset allowlist', 'lockdown for public content']),
  tool('playwright-mcp', 'Playwright MCP', 'mcp', 'Apache-2.0', 'adopt', 'Official browser MCP', ['isolated', 'pinned version, never @latest']),
  tool('filesystem-mcp', 'Filesystem MCP (reference)', 'mcp', 'Apache-2.0', 'gated', 'Scoped local file access', ['read-only', 'one project folder, never home']),
  tool('memory-mcp', 'Memory MCP (reference)', 'mcp', 'MIT', 'gated', 'Local knowledge-graph memory file', ['reference quality; Mem0 preferred']),
]);

export function validateStack(stack = OSS_AGENT_STACK) {
  const errors = [];
  const ids = new Set();
  for (const t of stack) {
    if (ids.has(t.id)) errors.push(`duplicate id: ${t.id}`);
    ids.add(t.id);
    if (!CATEGORIES.includes(t.category)) errors.push(`${t.id}: unknown category ${t.category}`);
    if (!['adopt', 'gated', 'reject'].includes(t.status)) errors.push(`${t.id}: unknown status ${t.status}`);
    const permissive = PERMISSIVE_LICENCES.includes(t.licence);
    const isolated = ISOLATED_ONLY_LICENCES.includes(t.licence);
    if (!permissive && !isolated) errors.push(`${t.id}: unreviewed licence ${t.licence}`);
    if (!permissive && t.status === 'adopt') errors.push(`${t.id}: non-permissive licence cannot be adopted for embedding`);
    if (!t.gates.length) errors.push(`${t.id}: no security/cost gates recorded`);
  }
  for (const c of CATEGORIES) {
    if (!stack.some((t) => t.category === c && t.status !== 'reject')) {
      errors.push(`category ${c} has no usable tool`);
    }
  }
  return errors;
}

export function stackSummary(stack = OSS_AGENT_STACK) {
  const by = (s) => stack.filter((t) => t.status === s).length;
  return Object.freeze({
    total: stack.length, adopt: by('adopt'), gated: by('gated'), reject: by('reject'),
    categories: Object.freeze(Object.fromEntries(
      CATEGORIES.map((c) => [c, stack.filter((t) => t.category === c).length]))),
  });
}

// A tool may join the production path only when adopted, permissively
// licensed, and every gate is satisfied by evidence (not assertion).
export function productionEligible(t, satisfiedGates = []) {
  return t.status === 'adopt'
    && PERMISSIVE_LICENCES.includes(t.licence)
    && t.gates.every((g) => satisfiedGates.includes(g));
}
