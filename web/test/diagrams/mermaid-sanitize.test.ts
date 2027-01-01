// FR-VIEW-MMD-02: external images in mermaid source are swapped for a local
// placeholder before rendering, and reported.
import { test } from "node:test";
import assert from "node:assert/strict";
import { BLOCKED_IMG, isExternal, scrubSvg, stripExternalImages } from "../../src/lib/diagrams/mermaid-sanitize.ts";

test("the placeholder is an inline data URL, never a remote one", () => {
  assert.match(BLOCKED_IMG, /^data:image\/svg\+xml;base64,[A-Za-z0-9+/=]+$/);
  assert.equal(isExternal(BLOCKED_IMG), false);
});

test("isExternal: any scheme or protocol-relative URL, but not data: or blob:", () => {
  for (const u of ["https://x/a.png", "http://x", "//x/a.png", "  https://x", "HTTP://X", "file:///etc/hosts", "ftp://x", "javascript:alert(1)"]) {
    assert.equal(isExternal(u), true, u);
  }
  for (const u of ["a.png", "./img/a.png", "../a.png", "/abs.png", "data:image/png;base64,AA", "blob:http://x/1", "DATA:image/png,x"]) {
    assert.equal(isExternal(u), false, u);
  }
});

test("node img: quoted URLs are replaced and reported", () => {
  const src = 'flowchart TD\n  A@{ img: "https://evil.example/a.png", label: "A" }\n  B@{ img: \'http://evil.example/b.png\' }';
  const out = stripExternalImages(src);
  assert.deepEqual(out.blocked, ["https://evil.example/a.png", "http://evil.example/b.png"]);
  assert.doesNotMatch(out.source, /evil\.example/);
  assert.ok(out.source.includes(`img: "${BLOCKED_IMG}"`));
  assert.ok(out.source.includes(`img: '${BLOCKED_IMG}'`));
  assert.match(out.source, /label: "A"/);
});

test("node img: unquoted http(s) URLs are replaced and reported", () => {
  const out = stripExternalImages("flowchart TD\n  A@{ img: https://evil.example/a.png, h: 60 }");
  assert.deepEqual(out.blocked, ["https://evil.example/a.png"]);
  assert.ok(out.source.includes(`img: "${BLOCKED_IMG}", h: 60`));
});

test("<img src> in labels is replaced, whatever the quotes or case", () => {
  const src = [
    'flowchart TD',
    '  A["<img src=\'https://evil.example/1.png\'> one"]',
    '  B["<IMG width=20 SRC="//evil.example/2.png"> two"]',
  ].join("\n");
  const out = stripExternalImages(src);
  assert.deepEqual(out.blocked, ["https://evil.example/1.png", "//evil.example/2.png"]);
  assert.doesNotMatch(out.source, /evil\.example/);
  assert.match(out.source, /one/);
  assert.match(out.source, /two/);
});

test("local and data images are left alone", () => {
  const src = [
    'flowchart TD',
    '  A@{ img: "assets/a.png" }',
    '  B@{ img: "data:image/png;base64,AAAA" }',
    '  C["<img src=\'./c.png\'>"]',
  ].join("\n");
  const out = stripExternalImages(src);
  assert.deepEqual(out.blocked, []);
  assert.equal(out.source, src);
});

test("a diagram with no images is unchanged", () => {
  const src = "sequenceDiagram\n  Alice->>Bob: https://example.com is just text";
  assert.deepEqual(stripExternalImages(src), { source: src, blocked: [] });
});

test("scrubSvg without a DOM leaves the SVG as it is (the source was already stripped)", () => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg"><image href="a.png"/></svg>';
  const blocked: string[] = [];
  assert.equal(scrubSvg(svg, blocked), svg);
  assert.deepEqual(blocked, []);
});
