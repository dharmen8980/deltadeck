import { test } from "node:test";
import assert from "node:assert/strict";

import {
  classifyIdentifier,
  DARK_PLUS_SEMANTIC,
  LIGHT_PLUS_SEMANTIC,
  recolorLine,
  SEMANTIC_LANGS,
  type SemanticSlot,
  type SemanticToken,
} from "../../src/lib/highlight/semantic-tokens.ts";

const SLOTS: SemanticSlot[] = [
  { key: "color", palette: LIGHT_PLUS_SEMANTIC },
  { key: "--shiki-dark", palette: DARK_PLUS_SEMANTIC },
];
const PLAIN = { color: "#000000", "--shiki-dark": "#D4D4D4" };
const D = DARK_PLUS_SEMANTIC.colors;
const L = LIGHT_PLUS_SEMANTIC.colors;

function line(...parts: [string, Record<string, string>][]): SemanticToken[] {
  let offset = 0;
  return parts.map(([content, style]) => {
    const tok = { content, offset, htmlStyle: { ...style } };
    offset += content.length;
    return tok;
  });
}

/** [content, dark colour] per token. */
function dark(tokens: SemanticToken[]): [string, string][] {
  return tokens.map((t) => [t.content, t.htmlStyle!["--shiki-dark"]]);
}

test("classifies identifiers like VS Code's semantic colours", () => {
  assert.equal(classifyIdentifier("self", "", "."), "keyword");
  assert.equal(classifyIdentifier("cls", "(", ")"), "keyword");
  assert.equal(classifyIdentifier("this", "", "."), "keyword");
  assert.equal(classifyIdentifier("create_app", "=", "("), "function");
  assert.equal(classifyIdentifier("getLogger", ".", "("), "function");
  assert.equal(classifyIdentifier("Println", ".", "("), "function");
  assert.equal(classifyIdentifier("app", ".", ","), "variable");
  assert.equal(classifyIdentifier("Settings", "", ""), "class");
  assert.equal(classifyIdentifier("Settings", "=", "("), "class");
  assert.equal(classifyIdentifier("T", "<", ">"), "class");
  assert.equal(classifyIdentifier("Component", ".", "{"), "class");
  assert.equal(classifyIdentifier("MAX_SIZE", "=", ""), "constant");
  assert.equal(classifyIdentifier("_DEFAULT", "", ""), "constant");
  assert.equal(classifyIdentifier("ID", ".", ")"), "constant");
  assert.equal(classifyIdentifier("settings", "", "="), "variable");
  assert.equal(classifyIdentifier("__name__", "(", ")"), "variable");
});

test("splits a plain token and colours each identifier in both themes", () => {
  const out = recolorLine(line(["log = logging.getLogger(", PLAIN], ["__name__", { color: "#001080", "--shiki-dark": "#9CDCFE" }], [")", PLAIN]), SLOTS);
  assert.deepEqual(dark(out), [
    ["log", D.variable],
    [" = ", "#D4D4D4"],
    ["logging", D.variable],
    [".", "#D4D4D4"],
    ["getLogger", D.function],
    ["(", "#D4D4D4"],
    ["__name__", "#9CDCFE"],
    [")", "#D4D4D4"],
  ]);
  assert.equal(out[4].htmlStyle!.color, L.function);
  assert.equal(out[0].htmlStyle!.color, L.variable);
  assert.deepEqual(
    out.map((t) => t.offset),
    [0, 3, 6, 13, 14, 23, 24, 32],
  );
});

test("context crosses token boundaries and ignores spaces", () => {
  const out = recolorLine(line(["print", { color: "#795E26", "--shiki-dark": "#DCDCAA" }], ["(app.name, ", PLAIN], ["self", { color: "#0000FF", "--shiki-dark": "#569CD6" }], [".x)", PLAIN]), SLOTS);
  assert.deepEqual(dark(out), [
    ["print", "#DCDCAA"],
    ["(", "#D4D4D4"],
    ["app", D.variable],
    [".", "#D4D4D4"],
    ["name", D.variable],
    [", ", "#D4D4D4"],
    ["self", "#569CD6"],
    [".", "#D4D4D4"],
    ["x", D.variable],
    [")", "#D4D4D4"],
  ]);
  const spaced = recolorLine(line(["foo (x)", PLAIN]), SLOTS);
  assert.equal(spaced[0].htmlStyle!["--shiki-dark"], D.function);
});

test("tokens not in the default foreground are never touched", () => {
  const str = { color: "#A31515", "--shiki-dark": "#CE9178" };
  const comment = { color: "#008000", "--shiki-dark": "#6A9955" };
  const input = line(['"hello world"', str], ["# call foo()", comment]);
  const out = recolorLine(input, SLOTS);
  assert.equal(out, input); // nothing plain: the same array back
  assert.deepEqual(dark(out), [
    ['"hello world"', "#CE9178"],
    ["# call foo()", "#6A9955"],
  ]);
});

test("only slots in their default foreground are recoloured", () => {
  const out = recolorLine(line(["value", { color: "#000000", "--shiki-dark": "#C586C0" }]), SLOTS);
  assert.equal(out[0].htmlStyle!.color, L.variable);
  assert.equal(out[0].htmlStyle!["--shiki-dark"], "#C586C0");
});

test("numbers and punctuation in plain text keep the default colour", () => {
  const out = recolorLine(line(["x[0] + 2", PLAIN]), SLOTS);
  assert.deepEqual(dark(out), [
    ["x", D.variable],
    ["[", "#D4D4D4"],
    ["0", "#D4D4D4"],
    ["] + ", "#D4D4D4"],
    ["2", "#D4D4D4"],
  ]);
});

test("single-theme tokens use the inline colour", () => {
  const out = recolorLine([{ content: "run()", offset: 0, color: "#D4D4D4" }], [{ key: "color", palette: DARK_PLUS_SEMANTIC }]);
  assert.equal(out[0].color, D.function);
  assert.equal(out[1].color, "#D4D4D4");
});

test("code grammars only; prose and data stay plain", () => {
  for (const lang of ["python", "typescript", "javascript", "tsx", "go", "rust", "java"]) assert.ok(SEMANTIC_LANGS.has(lang), lang);
  for (const lang of ["markdown", "yaml", "json", "shellscript", "sql", "html", "css"]) assert.ok(!SEMANTIC_LANGS.has(lang), lang);
});
