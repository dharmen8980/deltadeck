import { test } from "node:test";
import assert from "node:assert/strict";

import { toTsv, tsvField } from "../../src/lib/util/tsv.ts";

test("tsvField: plain values as they are, others quoted with quotes doubled", () => {
  assert.equal(tsvField("plain text, with comma"), "plain text, with comma");
  assert.equal(tsvField(""), "");
  assert.equal(tsvField("a\tb"), '"a\tb"');
  assert.equal(tsvField("line 1\nline 2"), '"line 1\nline 2"');
  assert.equal(tsvField("cr\r\nlf"), '"cr\r\nlf"');
  assert.equal(tsvField('say "hi"'), '"say ""hi"""');
});

test("toTsv: header then rows, padded to the width", () => {
  assert.equal(toTsv(["a", "b", "c"], [["1", "2"], ["x\ty", '"q"', "z"]], 3), 'a\tb\tc\n1\t2\t\n"x\ty"\t"""q"""\tz\n');
  assert.equal(toTsv([], [], 2), "\t\n");
});
