import { test } from "node:test";
import assert from "node:assert/strict";
import {
  compileFind,
  counterLabel,
  DEFAULT_FIND_OPTIONS,
  findInText,
  lineAt,
  lineStarts,
  matchesToLines,
  shiftPos,
  spansByLine,
  step,
} from "../../src/lib/find/core.ts";
import { lowerBound } from "../../src/lib/util/binary-search.ts";
import { opts, re, spans } from "../helpers/find.ts";

test("empty query compiles to nothing", () => {
  assert.equal(compileFind("", opts()), null);
});

test("plain text: case-insensitive by default, case-sensitive on request", () => {
  assert.deepEqual(spans("Foo foo FOO", "foo"), ["Foo", "foo", "FOO"]);
  assert.deepEqual(spans("Foo foo FOO", "foo", { caseSensitive: true }), ["foo"]);
});

test("plain text: regex characters are literal", () => {
  assert.deepEqual(spans("a.b axb (x) [y] $1 a\\b", "a.b"), ["a.b"]);
  assert.deepEqual(spans("(x) [y] $1 a\\b c/d", "(x)"), ["(x)"]);
  assert.deepEqual(spans("(x) [y] $1 a\\b c/d", "[y]"), ["[y]"]);
  assert.deepEqual(spans("(x) [y] $1 a\\b c/d", "$1"), ["$1"]);
  assert.deepEqual(spans("(x) [y] $1 a\\b c/d", "a\\b"), ["a\\b"]);
  assert.deepEqual(spans("(x) [y] $1 a\\b c/d", "c/d"), ["c/d"]);
});

test("whole word: no letter, digit or underscore around", () => {
  const t = "cat concat cat_x cats cat. (cat) 1cat café caté";
  const r = findInText(t, re("cat", { wholeWord: true }));
  assert.deepEqual(r.starts, [0, 22, 28]);
  // accented letters count as word characters
  assert.deepEqual(spans("café cafés", "café", { wholeWord: true }), ["café"]);
  assert.deepEqual(spans("Straße strasse", "straße", { wholeWord: true }), ["Straße"]);
});

test("whole word with a regex alternation wraps the whole pattern", () => {
  assert.deepEqual(spans("foo bar foobar barfoo", "foo|bar", { regex: true, wholeWord: true }), ["foo", "bar"]);
});

test("regex: groups, classes, anchors per line", () => {
  assert.deepEqual(spans("v1.2 v10.20 x3.4", "v\\d+\\.\\d+", { regex: true }), ["v1.2", "v10.20"]);
  assert.deepEqual(spans("ab\nab\nxab", "^ab", { regex: true }), ["ab", "ab"]);
  assert.deepEqual(spans("ab\nab\nxab", "ab$", { regex: true }), ["ab", "ab", "ab"]);
});

test("regex: a match never spans lines", () => {
  assert.deepEqual(spans("foo\nbar", "foo\\s*bar", { regex: true }), []);
  assert.deepEqual(spans("foo\nbar", "o\\s+", { regex: true }), []);
  assert.deepEqual(spans("foo \nbar", "o\\s+", { regex: true }), ["o "]);
});

test("invalid regex: an error, no throw", () => {
  for (const q of ["(", "[a-", "a{2,1}", "*a", "(?<n>a)(?<n>b)"]) {
    const c = compileFind(q, opts({ regex: true }));
    assert.ok(c && !c.ok, q);
    assert.ok(c.error.length > 0 && c.error.length <= 120);
    assert.ok(!c.error.startsWith("Invalid regular expression"), c.error);
  }
});

test("regex accepted without Unicode mode too (\\- and lone braces)", () => {
  assert.deepEqual(spans("a-b a_b", "a\\-b", { regex: true }), ["a-b"]);
  assert.deepEqual(spans("x{ y}", "x{", { regex: true }), ["x{"]);
});

test("zero-length matches are skipped and never loop", () => {
  assert.deepEqual(spans("abc", "^", { regex: true }), []);
  assert.deepEqual(spans("bab", "a*", { regex: true }), ["a"]);
  assert.deepEqual(spans("abc", "(?=b)", { regex: true }), []);
  assert.deepEqual(spans("a😀b", "x*", { regex: true }), []);
  assert.deepEqual(findInText("", re("x*", { regex: true })).starts, []);
});

test("overlapping occurrences: non-overlapping, left to right", () => {
  assert.deepEqual(findInText("aaaa", re("aa")).starts, [0, 2]);
  assert.deepEqual(findInText("aaa", re("aa")).starts, [0]);
});

test("unicode: astral characters, case folding, accents not folded", () => {
  const t = "😀 ok 😀 ÉCOLE école ecole";
  const r = findInText(t, re("😀"));
  assert.deepEqual(r.starts, [0, 6]);
  assert.equal(r.ends[0] - r.starts[0], 2);
  assert.deepEqual(spans(t, "école"), ["ÉCOLE", "école"]);
  assert.deepEqual(spans("ΣΊΣΥΦΟΣ σίσυφος", "σίσυφος"), ["ΣΊΣΥΦΟΣ", "σίσυφος"]);
  assert.deepEqual(spans("naïve naive", "naive"), ["naive"]);
  assert.deepEqual(spans("😀😀", ".", { regex: true }), ["😀", "😀"]);
});

test("cap: stops at max and says so", () => {
  const t = "x ".repeat(12000);
  const r = findInText(t, re("x"));
  assert.equal(r.starts.length, 5000);
  assert.equal(r.capped, true);
  const exact = findInText("x x x", re("x"), { max: 3 });
  assert.equal(exact.starts.length, 3);
  assert.equal(exact.capped, false);
  const small = findInText("x x x x", re("x"), { max: 3 });
  assert.equal(small.capped, true);
});

test("budget: stops when time runs out", () => {
  let t = 0;
  const now = () => (t += 1);
  const text = Array.from({ length: 5000 }, () => "a b c").join("\n");
  const r = findInText(text, re("a"), { budgetMs: 20, now });
  assert.equal(r.timedOut, true);
  assert.ok(r.starts.length > 0 && r.starts.length < 5000);
  const ok = findInText(text, re("a"), { budgetMs: 1e9 });
  assert.equal(ok.timedOut, false);
  assert.equal(ok.starts.length, 5000);
});

test("budget on one long line with many matches", () => {
  let t = 0;
  const r = findInText("ab".repeat(100000), re("b"), { budgetMs: 10, now: () => (t += 1), max: 1e9 });
  assert.equal(r.timedOut, true);
  assert.ok(r.starts.length < 100000);
});

test("line mapping: starts, lineAt, matchesToLines, spansByLine", () => {
  const text = "alpha\nbeta alpha\n\nalpha";
  const ls = lineStarts(text);
  assert.deepEqual(ls, [0, 6, 17, 18]);
  assert.equal(lineAt(ls, 0), 1);
  assert.equal(lineAt(ls, 5), 1); // the newline belongs to line 1
  assert.equal(lineAt(ls, 6), 2);
  assert.equal(lineAt(ls, 18), 4);
  const r = findInText(text, re("alpha"));
  const lm = matchesToLines(ls, r);
  assert.deepEqual(lm, [
    { line: 1, start: 0, end: 5 },
    { line: 2, start: 5, end: 10 },
    { line: 4, start: 0, end: 5 },
  ]);
  assert.deepEqual([...spansByLine(lm)], [
    [1, [[0, 5]]],
    [2, [[5, 10]]],
    [4, [[0, 5]]],
  ]);
  // a text that starts at a later line (a segment of a large file)
  assert.equal(matchesToLines(ls, r, 1001)[2].line, 1004);
});

test("large file: a match only in the middle maps to its line", () => {
  const lines = Array.from({ length: 40000 }, (_, i) => `const value_${i} = ${i};`);
  lines[20000] = "const needle = 'here';";
  const text = lines.join("\n") + "\n";
  assert.ok(text.length > 300 * 1024);
  const r = findInText(text, re("needle"));
  assert.equal(r.starts.length, 1);
  const lm = matchesToLines(lineStarts(text), r);
  assert.deepEqual(lm, [{ line: 20001, start: 6, end: 12 }]);
});

test("CRLF lines: the carriage return is not part of the line, columns unchanged", () => {
  const text = "foo\r\nbar foo\r\n";
  const r = findInText(text, re("foo$", { regex: true }));
  // the line ends before its "\r", as the rendered line does
  assert.equal(r.starts.length, 2);
  const lm = matchesToLines(lineStarts(text), findInText(text, re("foo")));
  assert.deepEqual(lm, [
    { line: 1, start: 0, end: 3 },
    { line: 2, start: 4, end: 7 },
  ]);
});

test("lowerBound", () => {
  assert.equal(lowerBound([1, 3, 5], 0), 0);
  assert.equal(lowerBound([1, 3, 5], 3), 1);
  assert.equal(lowerBound([1, 3, 5], 4), 2);
  assert.equal(lowerBound([1, 3, 5], 9), 3);
  assert.equal(lowerBound([], 9), 0);
});

test("counter and stepping", () => {
  assert.equal(counterLabel(2, 17, false), "3 of 17");
  assert.equal(counterLabel(0, 5000, true), "1 of 5,000+");
  assert.equal(counterLabel(-1, 0, false), "No results");
  assert.equal(counterLabel(-1, 4, false), "4 found");
  assert.deepEqual(step(-1, 3, 1), { index: 0, wrapped: false });
  assert.deepEqual(step(-1, 3, -1), { index: 2, wrapped: false });
  assert.deepEqual(step(2, 3, 1), { index: 0, wrapped: true });
  assert.deepEqual(step(0, 3, -1), { index: 2, wrapped: true });
  assert.deepEqual(step(1, 3, 1), { index: 2, wrapped: false });
  assert.deepEqual(step(0, 0, 1), { index: -1, wrapped: false });
});

test("compileFind: error messages are short and regex mode falls back to non-unicode", () => {
  const bad = compileFind("(", { ...DEFAULT_FIND_OPTIONS, regex: true });
  assert.ok(bad && !bad.ok);
  if (bad && !bad.ok) assert.doesNotMatch(bad.error, /^Invalid regular expression/);
  const loose = compileFind("a\\-b", { ...DEFAULT_FIND_OPTIONS, regex: true });
  assert.ok(loose && loose.ok);
  if (loose && loose.ok) assert.deepEqual(findInText("xa-b", loose.re).starts, [1]);
});

test("CRLF: `$` matches at the end of a line, offsets unchanged", () => {
  const text = "a foo\r\nb foo\r\nfoo x\r\n";
  const r = findInText(text, re("foo$", { regex: true }));
  assert.deepEqual(r.starts, [2, 9]);
  assert.deepEqual(r.ends, [5, 12]);
  assert.deepEqual(spans(text, "foo"), ["foo", "foo", "foo"]);
});

test("shiftPos: a place keeps its text through an edit before it", () => {
  const before = "Title\nSome foo text and Foo again.";
  const after = "Title\nA new line here\nSome foo text and Foo again.";
  const pos = before.indexOf("Foo");
  assert.equal(after.slice(shiftPos(before, after, pos), shiftPos(before, after, pos) + 3), "Foo");
  assert.equal(shiftPos(before, after, 2), 2); // before the edit
  assert.equal(shiftPos(before, before, 9), 9);
  // removed text around the place: the start of the edit
  assert.equal(shiftPos("abcXYZdef", "abcdef", 4), 3);
  assert.equal(shiftPos("abcXYZdef", "abcdef", 7), 4);
});
