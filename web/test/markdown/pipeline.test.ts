// FR-VIEW-MD-01 (raw HTML sanitised, heading ids) and FR-VIEW-MD-04 (external
// images never loaded): the viewer's own plugin list run through react-markdown.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ReactMarkdown from "react-markdown";
import { MARKDOWN_REMARK_PLUGINS, markdownImage, markdownRehypePlugins } from "../../src/lib/markdown/pipeline.ts";

const render = (text: string) =>
  renderToStaticMarkup(
    createElement(ReactMarkdown, { remarkPlugins: MARKDOWN_REMARK_PLUGINS, rehypePlugins: markdownRehypePlugins() }, text),
  );

test("script, style and event handlers in raw HTML are removed", () => {
  const html = render(
    [
      "<script>alert(1)</script>",
      "",
      "<style>body{display:none}</style>",
      "",
      '<div onclick="alert(1)" onmouseover="x()">hi</div>',
      "",
      '<img src="a.png" onerror="alert(1)">',
    ].join("\n"),
  );
  assert.doesNotMatch(html, /<script|<style|alert\(1\)|onclick|onmouseover|onerror/i);
  assert.match(html, /hi/);
});

test("javascript: and other unsafe link targets are dropped", () => {
  const html = render(
    [
      '<a href="javascript:alert(1)">raw</a>',
      "",
      "[md](javascript:alert(2))",
      "",
      '<a href="vbscript:x">vb</a> <a href="data:text/html,<b>x</b>">data</a>',
    ].join("\n"),
  );
  assert.doesNotMatch(html, /javascript:|vbscript:|data:text/i);
  assert.match(html, />raw</);
  assert.match(html, />md</);
});

test("frames, objects, forms and embedded media are not rendered", () => {
  const html = render(
    [
      '<iframe src="https://evil.example/"></iframe>',
      '<object data="https://evil.example/x.swf"></object>',
      '<embed src="https://evil.example/x">',
      '<video src="https://evil.example/v.mp4" poster="https://evil.example/p.png"></video>',
      '<audio src="https://evil.example/a.mp3"></audio>',
      '<form action="https://evil.example/"><button formaction="https://evil.example/">go</button></form>',
      '<link rel="stylesheet" href="https://evil.example/s.css">',
      '<meta http-equiv="refresh" content="0;url=https://evil.example/">',
      '<base href="https://evil.example/">',
    ].join("\n"),
  );
  assert.doesNotMatch(html, /<(iframe|object|embed|video|audio|form|link|meta|base)\b/i);
  assert.doesNotMatch(html, /evil\.example/);
});

test("style, srcset and other resource-loading attributes are stripped", () => {
  const html = render(
    [
      '<p style="background:url(https://evil.example/bg.png)">styled</p>',
      '<img src="local.png" srcset="https://evil.example/2x.png 2x" alt="pic">',
      '<div background="https://evil.example/bg.png">bg</div>',
    ].join("\n"),
  );
  assert.doesNotMatch(html, /style=|srcset|background=|evil\.example/);
  assert.match(html, /src="local.png"/);
});

test("ids and names are prefixed so a document cannot clobber page globals", () => {
  const html = render('<a id="config" name="location">x</a>');
  assert.match(html, /id="user-content-config"/);
  assert.match(html, /name="user-content-location"/);
  assert.doesNotMatch(html, /id="config"|name="location"/);
});

test("GFM still works and headings get slug ids", () => {
  const html = render("# Hello World\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n- [x] done\n\n~~gone~~\n");
  assert.match(html, /<h1 id="hello-world">Hello World<\/h1>/);
  assert.match(html, /<table>/);
  assert.match(html, /<input type="checkbox"[^>]*checked=""/);
  assert.match(html, /<del>gone<\/del>/);
});

test("safe raw HTML survives sanitising", () => {
  const html = render('<details><summary>More</summary>\n\n<kbd>Ctrl</kbd> <sub>2</sub>\n\n</details>');
  assert.match(html, /<details><summary>More<\/summary>/);
  assert.match(html, /<kbd>Ctrl<\/kbd>/);
});

test("the change-marks plugin runs after sanitize, so its attributes survive", () => {
  const html = renderToStaticMarkup(
    createElement(
      ReactMarkdown,
      {
        remarkPlugins: MARKDOWN_REMARK_PLUGINS,
        rehypePlugins: markdownRehypePlugins({ ranges: [{ start: 3, end: 3, kind: "added" }], removed: [] }),
      },
      "# A\n\nnew paragraph\n",
    ),
  );
  assert.match(html, /<p data-change="added"[^>]*>new paragraph<\/p>/);
  assert.doesNotMatch(render("# A\n\nnew paragraph\n"), /data-change/);
});

test("external image sources are never loaded", () => {
  for (const src of [
    "https://evil.example/t.png",
    "http://evil.example/t.png",
    "//evil.example/t.png",
    "HTTPS://EVIL.example/t.png",
    "data:image/png;base64,AAAA",
    "file:///etc/passwd",
    "javascript:alert(1)",
    "ftp://evil.example/t.png",
  ]) {
    assert.deepEqual(markdownImage("docs/readme.md", src), { kind: "external" }, src);
  }
});

test("relative images resolve against the document's folder", () => {
  assert.deepEqual(markdownImage("docs/readme.md", "img/a.png"), { kind: "file", path: "docs/img/a.png" });
  assert.deepEqual(markdownImage("docs/readme.md", "./a.png"), { kind: "file", path: "docs/a.png" });
  assert.deepEqual(markdownImage("docs/readme.md", "../top.png"), { kind: "file", path: "top.png" });
  assert.deepEqual(markdownImage("docs/readme.md", "/root.png"), { kind: "file", path: "root.png" });
  assert.deepEqual(markdownImage("docs/readme.md", "my%20pic.png?v=2#x"), { kind: "file", path: "docs/my pic.png" });
});

test("images that leave the folder or have no path are missing", () => {
  assert.deepEqual(markdownImage("readme.md", "../../outside.png"), { kind: "missing" });
  assert.deepEqual(markdownImage("readme.md", "#only-a-hash"), { kind: "missing" });
});

test("raw <img> with an external src reaches the image policy (the component blocks it)", () => {
  // The sanitiser keeps http(s) src on <img>; MdImage (markdownImage) is what refuses it.
  const html = render('<img src="https://evil.example/t.png" alt="x">');
  const src = /src="([^"]+)"/.exec(html)?.[1] ?? "";
  assert.equal(markdownImage("readme.md", src).kind, "external");
});
