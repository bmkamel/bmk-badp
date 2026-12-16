import { test } from "node:test";
import assert from "node:assert/strict";
import {
  SKILL_PACKS, SKILL_SECTION_MARKER, GOVERNANCE_INVARIANTS,
  getSkillPack, selectSkillPacks, buildSkillPromptSection,
  injectSkillPacks, evaluateProficiency, validateSkillPacks,
} from "../src/role-skills.mjs";

test("nine required packs exist and are structurally valid", () => {
  assert.deepEqual(SKILL_PACKS.map((p) => p.id).sort(), [
    "backend", "database", "devops", "frontend", "product",
    "prompt-engineering", "research", "security", "testing",
  ]);
  assert.deepEqual(validateSkillPacks(), []);
  for (const p of SKILL_PACKS) assert.ok(p.benchmarks.length >= 3, p.id);
});

test("selection is deterministic and task/path/role aware", () => {
  const input = { role: "security reviewer", task: "fix oauth token session handling", paths: ["src/auth.mjs"] };
  const a = selectSkillPacks(input).map((p) => p.id);
  const b = selectSkillPacks(input).map((p) => p.id);
  assert.deepEqual(a, b);
  assert.equal(a[0], "security");
  assert.ok(a.length <= 2);
  assert.deepEqual(selectSkillPacks({ task: "zzzz unrelated" }), []);
  assert.deepEqual(selectSkillPacks({ skillIds: ["devops", "nope"] }).map((p) => p.id), ["devops"]);
});

test("prompt section carries marker, playbook, and governance footer", () => {
  const s = buildSkillPromptSection({ task: "add a database migration for d1 sql table" });
  assert.ok(s.includes(SKILL_SECTION_MARKER));
  assert.ok(s.includes("Database Engineering"));
  for (const g of GOVERNANCE_INVARIANTS) assert.ok(s.includes(g), g);
  assert.match(s, /never-paid/i);
  assert.match(s, /locked tests/i);
});

test("section respects maxChars and always keeps governance", () => {
  const s = buildSkillPromptSection(
    { task: "frontend ui css backend api database sql security auth testing ci devops deploy product research prompt agent" },
    { limit: 9, maxChars: 1500, compact: true },
  );
  assert.ok(s.length <= 1500 + 64, `length ${s.length}`);
  assert.match(s, /Governance outranks skill packs/);
});

test("injection is idempotent and a no-op without a matching pack", () => {
  const once = injectSkillPacks("Do the task.", { task: "write regression tests for ci" });
  assert.ok(once.startsWith("Do the task."));
  assert.equal(injectSkillPacks(once, { task: "write regression tests for ci" }), once);
  assert.equal(injectSkillPacks("Do the task.", { task: "zzzz" }), "Do the task.");
});

test("proficiency requires recorded, verified evidence — not self-claims", () => {
  const pack = getSkillPack("testing");
  const [b1, b2, b3] = pack.benchmarks.map((b) => b.id);
  assert.equal(evaluateProficiency("testing", []).level, 0);
  // Passed but no artifact: does not count.
  assert.equal(evaluateProficiency("testing", [{ benchmarkId: b1, passed: true }]).level, 0);
  assert.equal(evaluateProficiency("testing", [
    { benchmarkId: b1, passed: true, artifact: "PR#1", independentVerifications: 0 },
  ]).level, 1);
  assert.equal(evaluateProficiency("testing", [
    { benchmarkId: b1, passed: true, artifact: "PR#1", independentVerifications: 1 },
    { benchmarkId: b2, passed: true, artifact: "PR#2", independentVerifications: 0 },
  ]).level, 2);
  const full = [b1, b2, b3].map((id) => ({
    benchmarkId: id, passed: true, artifact: "PR#x", independentVerifications: 2,
  }));
  assert.equal(evaluateProficiency("testing", full).level, 3);
  assert.equal(evaluateProficiency("testing", [
    ...full,
    { benchmarkId: b1, passed: true, artifact: "docs/playbook", independentVerifications: 1, teachingArtifact: true },
  ]).level, 4);
  const r = evaluateProficiency("testing", full.slice(0, 1));
  assert.deepEqual(r.missingBenchmarks.sort(), [b2, b3].sort());
  assert.equal(evaluateProficiency("nope", []).error, "unknown pack");
});

test("packs never instruct paid routes or weakening governance", () => {
  const text = JSON.stringify(SKILL_PACKS).toLowerCase();
  for (const banned of ["use a paid", "paid api key", "skip the locked", "edit locked tests to", "bypass quorum", "ignore protected"]) {
    assert.ok(!text.includes(banned), banned);
  }
});

test("compact section fits the free per-request prompt budget", () => {
  const s = buildSkillPromptSection(
    { role: "frontend-engineer", task: "improve dashboard page", paths: ["public/app.js"] },
    { limit: 1, maxChars: 1600, compact: true },
  );
  assert.ok(s.length <= 1600, `length ${s.length}`);
  assert.match(s, /Frontend Engineering/);
  assert.match(s, /never-paid/);
  assert.match(s, /locked tests/);
});

test("pipeline message() injects the role skill pack within budget", async () => {
  const { message } = await import("../src/free-agent-pipeline.mjs");
  const agent = { role: "frontend-engineer", system: "You are an agent.", schema: { type: "object" } };
  const user = { contract: { title: "Dashboard page", objective: "Improve the ui layout", allowedPaths: ["public/app.js"],      acceptance: [        "Dashboard must render at 390px with zero horizontal overflow in tests",        "All dashboard tests must pass with zero failures",      ] } };
  const [system, userMsg] = message(agent, user);
  assert.ok(system.content.includes(SKILL_SECTION_MARKER));
  assert.match(system.content, /Frontend Engineering/);
  assert.match(system.content, /never-paid/);
  assert.match(system.content, /one JSON object/);
  assert.ok(Buffer.byteLength(JSON.stringify([system, userMsg])) < 16000);
});
