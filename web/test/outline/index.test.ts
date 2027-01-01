import { test } from "node:test";
import assert from "node:assert/strict";
import { outlineTargetFor } from "../../src/lib/outline/index.ts";

test("outlineTargetFor: languages by extension", () => {
  assert.deepEqual(outlineTargetFor("PY"), { lang: "python", variant: "" });
  assert.deepEqual(outlineTargetFor("tsx"), { lang: "javascript", variant: "tsx" });
  assert.deepEqual(outlineTargetFor("mjs"), { lang: "javascript", variant: "jsx" });
  assert.deepEqual(outlineTargetFor("scss"), { lang: "css", variant: "scss" });
  assert.deepEqual(outlineTargetFor("htm"), { lang: "html", variant: "" });
  assert.equal(outlineTargetFor("cs")?.lang, "csharp");
  assert.equal(outlineTargetFor("zsh")?.lang, "shell");
  for (const ext of ["go", "rs", "md", "json", "yaml", "docx", ""]) assert.equal(outlineTargetFor(ext), null);
});
