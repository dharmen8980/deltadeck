import { test } from "node:test";
import assert from "node:assert/strict";

import { isDockerfile, isHtmlJinja, languageFor } from "../../src/lib/highlight/languages.ts";

test("languageFor: one row per extension, any case", () => {
  assert.deepEqual(languageFor("TS"), { shiki: "typescript", editor: "typescript", outline: { lang: "javascript", variant: "ts" } });
  assert.equal(languageFor("jsx")?.shiki, "javascript");
  assert.equal(languageFor("jsx")?.editor, "jsx");
  // outlined and editable, but no grammar in the Shiki bundle
  assert.equal(languageFor("scss")?.shiki, undefined);
  assert.equal(languageFor("scss")?.outline?.variant, "scss");
  assert.equal(languageFor("java")?.editor, "plain");
  assert.equal(languageFor("go")?.outline, undefined);
  for (const ext of ["j2", "J2", "jinja", "jinja2"]) assert.deepEqual(languageFor(ext), { shiki: "jinja", editor: "jinja", outline: undefined });
  for (const ext of ["", "docx", "constructor", "toString"]) assert.equal(languageFor(ext), undefined);
});

test("isDockerfile", () => {
  for (const n of ["Dockerfile", "dockerfile", "Dockerfile.dev", "app.dockerfile"]) assert.ok(isDockerfile(n), n);
  for (const n of ["Dockerfiles", "my-Dockerfile", "docker-compose.yml"]) assert.ok(!isDockerfile(n), n);
});

test("isHtmlJinja", () => {
  for (const n of ["index.html.j2", "page.HTM.jinja", "a.html.jinja2"]) assert.ok(isHtmlJinja(n), n);
  for (const n of ["config.yaml.j2", "a.j2", "html.j2", "index.html", "a.html.j2.bak"]) assert.ok(!isHtmlJinja(n), n);
});
