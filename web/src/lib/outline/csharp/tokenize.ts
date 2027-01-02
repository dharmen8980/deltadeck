// C# outline: the tokenizer. Comments, strings (regular, verbatim, interpolated, raw), char
// literals and preprocessor lines are skipped, so braces inside them do not count.

import { Budget, NO_BUDGET } from "../common.ts";
import { CHAR_LITERAL_SCAN, ID_PART, ID_START, PUNCT2, STRING_PREFIX_SCAN } from "./keywords.ts";
import { LF_CODE } from "../../constants/chars.ts";

/** The one three-character operator the tokenizer keeps whole (PUNCT2 holds the two-character ones). */
const NULL_ASSIGN = "??=";

export interface Tok {
  t: string;
  /** identifier, punctuation, literal */
  k: "id" | "p" | "lit";
  line: number;
}

/** Tokens of C# source, without comments, strings' contents and preprocessor lines. */
export function tokenize(text: string, budget: Budget = NO_BUDGET): Tok[] {
  const toks: Tok[] = [];
  const n = text.length;
  let i = 0;
  let line = 1;
  let lineStart = true; // only whitespace so far on this line

  const skipString = (j: number): number => {
    // text[j] is the opening quote of a regular string
    j++;
    while (j < n && text[j] !== '"' && text[j] !== "\n") j += text[j] === "\\" ? 2 : 1;
    return Math.min(n, j + 1);
  };
  const skipVerbatim = (j: number): number => {
    // text[j] is the opening quote of @"..."
    j++;
    for (; j < n; j++) {
      if (text[j] === '"') {
        if (text[j + 1] === '"') j++;
        else return j + 1;
      }
    }
    return n;
  };
  const skipRaw = (j: number): number => {
    // text[j..] starts with 3+ quotes; ends at the same number of quotes
    let q = 0;
    while (text[j + q] === '"') q++;
    const close = '"'.repeat(q);
    const end = text.indexOf(close, j + q);
    return end === -1 ? n : end + q;
  };
  const skipChar = (j: number): number => {
    // text[j] is "'"
    let k = j + 1;
    while (k < n && k - j < CHAR_LITERAL_SCAN && text[k] !== "'" && text[k] !== "\n") k += text[k] === "\\" ? 2 : 1;
    return text[k] === "'" ? k + 1 : j + 1;
  };
  /** An interpolated string: holes are code (which can contain strings and braces). */
  const skipInterpolated = (j: number, verbatim: boolean): number => {
    j++;
    while (j < n) {
      const c = text[j];
      if (c === '"') {
        if (verbatim && text[j + 1] === '"') {
          j += 2;
          continue;
        }
        return j + 1;
      }
      if (!verbatim && c === "\\") {
        j += 2;
        continue;
      }
      if (!verbatim && c === "\n") return j;
      if (c === "{") {
        if (text[j + 1] === "{") {
          j += 2;
          continue;
        }
        let depth = 1;
        j++;
        while (j < n && depth > 0) {
          const d = text[j];
          if (d === "{") depth++;
          else if (d === "}") depth--;
          else if (d === '"') {
            j = skipString(j);
            continue;
          } else if (d === "'") {
            j = skipChar(j);
            continue;
          } else if (d === "@" && text[j + 1] === '"') {
            j = skipVerbatim(j + 1);
            continue;
          }
          j++;
        }
        continue;
      }
      j++;
    }
    return n;
  };
  const countLines = (from: number, to: number) => {
    for (let k = from; k < to; k++) if (text.charCodeAt(k) === LF_CODE) line++;
  };

  while (i < n) {
    budget.tick();
    const c = text[i];
    if (c === "\n") {
      line++;
      i++;
      lineStart = true;
      continue;
    }
    if (c === " " || c === "\t" || c === "\r" || c === "\f" || c === "\v" || c === "﻿") {
      i++;
      continue;
    }
    const wasLineStart = lineStart;
    lineStart = false;
    if (c === "#" && wasLineStart) {
      // preprocessor directive: #region, #if, #pragma ...
      const e = text.indexOf("\n", i);
      i = e === -1 ? n : e;
      continue;
    }
    if (c === "/" && text[i + 1] === "/") {
      const e = text.indexOf("\n", i);
      i = e === -1 ? n : e;
      continue;
    }
    if (c === "/" && text[i + 1] === "*") {
      const e = text.indexOf("*/", i + 2);
      const j = e === -1 ? n : e + 2;
      countLines(i, j);
      i = j;
      continue;
    }
    let strEnd = -1;
    if (c === '"') strEnd = text.startsWith('"""', i) ? skipRaw(i) : skipString(i);
    else if (c === "'") strEnd = skipChar(i);
    else if ((c === "$" || c === "@") && /^(\$+@?|@\$+|@)"/.test(text.slice(i, i + STRING_PREFIX_SCAN))) {
      const m = /^(\$+@?|@\$+|@)/.exec(text.slice(i, i + STRING_PREFIX_SCAN))!;
      const prefix = m[1];
      const q = i + prefix.length;
      if (text.startsWith('"""', q)) strEnd = skipRaw(q);
      else if (prefix === "@") strEnd = skipVerbatim(q);
      else strEnd = skipInterpolated(q, prefix.includes("@"));
    }
    if (strEnd !== -1) {
      toks.push({ t: '""', k: "lit", line });
      countLines(i, strEnd);
      i = strEnd;
      continue;
    }
    if (ID_START.test(c)) {
      let j = i + 1;
      while (j < n && ID_PART.test(text[j])) j++;
      toks.push({ t: c === "@" ? text.slice(i + 1, j) : text.slice(i, j), k: "id", line });
      i = j;
      continue;
    }
    if (c >= "0" && c <= "9") {
      let j = i + 1;
      while (j < n && /[\w.]/.test(text[j])) j++;
      toks.push({ t: text.slice(i, j), k: "lit", line });
      i = j;
      continue;
    }
    const two = text.slice(i, i + 2);
    if (text.startsWith(NULL_ASSIGN, i)) {
      toks.push({ t: NULL_ASSIGN, k: "p", line });
      i += NULL_ASSIGN.length;
    } else if (PUNCT2.has(two)) {
      toks.push({ t: two, k: "p", line });
      i += 2;
    } else {
      toks.push({ t: c, k: "p", line });
      i++;
    }
  }
  return toks;
}
