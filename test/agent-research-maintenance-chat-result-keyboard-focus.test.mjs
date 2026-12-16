import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { renderResult } from "../preview/chat-result.mjs";

test("renderResult should include the maintenance marker for keyboard focus", () => {
  const task = { prompt: "report", attachment_name: "data.csv", attachment_text: "1,2,3" };
  const metrics = { queued: 1, running: 0, paused: 0, review: 1, blocked: 0 };
  const html = renderResult({ task, kind: 'report', advice: null, metrics });

  // The acceptance criteria states the marker must be present in the rendered output.
  // This test fails on the current code because the marker is absent.
  assert.ok(
    html.includes('data-badp-maintenance="keyboard-focus"'),
    "The rendered HTML must contain the exact marker: data-badp-maintenance=\"keyboard-focus\""
  );
});

test("renderResult should provide Arabic labels when prompt is Arabic", () => {
  const task = { prompt: "تقرير", attachment_name: "data.csv", attachment_text: "1,2,3" };
  const metrics = { queued: 1, running: 0, paused: 0, review: 1, blocked: 0 };
  const html = renderResult({ task, kind: 'report', advice: null, metrics });

  // Verify Arabic directionality and labels are applied
  assert.ok(html.includes('dir="rtl"'), "Should set direction to RTL for Arabic");
  assert.ok(html.includes('تقرير المهام'), "Should use Arabic labels for report kind");
});