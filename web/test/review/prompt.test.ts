import { test } from "node:test";
import assert from "node:assert/strict";
import { basketItem } from "../../src/lib/review/basket-item.ts";
import { buildPrompt, diffBody, PROMPT_INTRO } from "../../src/lib/review/prompt.ts";

test("diffBody: context lines inside a block, pure additions and removals", () => {
  assert.equal(diffBody("a\nb\nc", "a\nB\nc"), " a\n-b\n+B\n c");
  assert.equal(diffBody("", "x\ny"), "+x\n+y");
  assert.equal(diffBody("x", ""), "-x");
});

test("buildPrompt: intro, per file, numbered items with a diff fence, notes and cuts", () => {
  const h1 = { kind: "modified" as const, start: 7, end: 7, beforeText: "Run npm i.", afterText: "Run pnpm i." };
  const h2 = { kind: "added" as const, start: 3, end: 4, beforeText: "", afterText: "x = 1\ns = '```'" };
  const long = Array.from({ length: 65 }, (_, i) => `r${i}`).join("\n");
  const h3 = { kind: "removed" as const, start: null, end: null, removedBefore: null, beforeText: long, afterText: "" };
  const i1 = { ...basketItem("docs/setup.md", "markdown", h1, "Setup > Install"), note: "  keep npm  " };
  const i2 = basketItem("src/a.py", "code", h2, "Line 3-4");
  const i3 = basketItem("docs/setup.md", "markdown", h3, "Setup");
  const p = buildPrompt([i1, i2, i3]);
  assert.ok(p.startsWith(`${PROMPT_INTRO}\n\n## docs/setup.md\n\n### 1. Setup > Install (edited)\n\n\`\`\`diff\n-Run npm i.\n+Run pnpm i.\n\`\`\`\n\nNote: keep npm\n`));
  assert.ok(p.includes("### 2. Setup (removed)"));
  assert.ok(p.includes("(Not shown: 5 more lines of the old text.)"));
  assert.ok(p.includes("## src/a.py\n\n### 3. Line 3-4 (added)\n\n````diff\n+x = 1\n+s = '```'\n````"));
  assert.ok(p.includes("Note: none; check this change and fix anything wrong."));
  assert.ok(p.endsWith("\n"));
  // Opened below the repo root: paths are repo-relative.
  const q = buildPrompt([i2], "web/");
  assert.ok(q.includes("\n## web/src/a.py\n"));
  // One change copied on its own: no intro, and only a note that was typed.
  const one = buildPrompt([i2], "", true);
  assert.ok(one.startsWith("## src/a.py\n\n### 1. Line 3-4 (added)"));
  assert.ok(!one.includes(PROMPT_INTRO) && !one.includes("Note:"));
  assert.ok(buildPrompt([{ ...i2, note: "rename it" }], "", true).endsWith("\nNote: rename it\n"));
});
