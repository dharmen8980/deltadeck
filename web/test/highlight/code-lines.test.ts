import { test } from "node:test";
import assert from "node:assert/strict";

import { escapeHtml, parseLineHash, plainHtml } from "../../src/lib/highlight/code-lines.ts";

test("code-lines: line hashes and plain lines", () => {
  assert.equal(parseLineHash("L12"), 12);
  assert.equal(parseLineHash("heading"), null);
  assert.equal(escapeHtml(`<a href="x">&'`), "&lt;a href=&quot;x&quot;&gt;&amp;&#39;");
  assert.equal(
    plainHtml("a\n<b>\n"),
    '<pre class="shiki"><code><span class="line" data-line="1" id="L1">a</span>\n<span class="line" data-line="2" id="L2">&lt;b&gt;</span></code></pre>',
  );
});
