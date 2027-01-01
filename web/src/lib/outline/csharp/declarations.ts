// C# outline: what one declaration head (the tokens before a `{`, `;` or `=>`) declares.

import type { SymbolKind } from "../common.ts";
import { MODIFIERS, NOT_NAMES, TYPE_WORDS } from "./keywords.ts";
import type { Tok } from "./tokenize.ts";

export type Scope = "file" | "namespace" | "type";

const isTypeEnd = (tk: Tok) => tk.k === "id" || [">", "]", "?", "*", ")"].includes(tk.t);

/** Name of a member whose parameter list opens at head[p]; null when it is not a declaration. */
function memberAt(
  head: Tok[],
  p: number,
  modsEnd: number,
  typeName: string | null,
): { name: string; line: number; kind: SymbolKind } | null {
  let k = p - 1;
  if (k < modsEnd) return null;
  // generic method: M<T>(
  if (head[k].t === ">") {
    let depth = 0;
    for (; k >= modsEnd; k--) {
      if (head[k].t === ">") depth++;
      else if (head[k].t === "<") {
        depth--;
        if (depth === 0) break;
      }
    }
    k--;
    if (k < modsEnd) return null;
  }
  const nameTok = head[k];
  if (nameTok.k !== "id" || NOT_NAMES.has(nameTok.t) || MODIFIERS.has(nameTok.t)) return null;
  let name = nameTok.t;
  // explicit interface implementation: void IDisposable.Dispose()
  let q = k - 1;
  while (q - 1 >= modsEnd && (head[q].t === "." || head[q].t === "::") && head[q - 1].k === "id") {
    name = `${head[q - 1].t}${head[q].t}${name}`;
    q -= 2;
  }
  // what precedes the (qualified) name: the return type, or nothing (constructor), or "~" (finalizer)
  const before = q >= modsEnd ? head[q] : null;
  if (!before) {
    if (typeName && name === typeName) return { name, line: nameTok.line, kind: "constructor" };
    return null;
  }
  if (before.t === "~" && q === modsEnd && typeName && name === typeName)
    return { name: `~${name}`, line: nameTok.line, kind: "method" };
  if (!isTypeEnd(before)) return null;
  const first = head[modsEnd];
  if (first.k !== "id" && first.t !== "(") return null;
  if (first.k === "id" && NOT_NAMES.has(first.t)) return null;
  return { name, line: nameTok.line, kind: "method" };
}

export type Decl =
  | { type: "namespace"; name: string; line: number }
  | { type: "type"; kind: SymbolKind; name: string; line: number }
  | { type: "member"; kind: SymbolKind; name: string; line: number }
  | null;

/** What the tokens before a `{`, `;` or `=>` declare in `scope` (null: nothing to list). */
export function classify(head: Tok[], scope: Scope, typeName: string | null, term: string): Decl {
  let s = 0;
  // leading [attributes]
  while (s < head.length && head[s].t === "[") {
    let depth = 0;
    for (; s < head.length; s++) {
      if (head[s].t === "[") depth++;
      else if (head[s].t === "]" && --depth === 0) break;
    }
    s++;
  }
  if (s >= head.length) return null;
  if (head[s].t === "namespace") {
    let name = "";
    let line = head[s].line;
    for (let j = s + 1; j < head.length && (head[j].k === "id" || head[j].t === "."); j++) {
      if (!name) line = head[j].line;
      name += head[j].t;
    }
    return name ? { type: "namespace", name, line } : null;
  }
  let m = s;
  let isEvent = false;
  while (m < head.length && head[m].k === "id" && (MODIFIERS.has(head[m].t) || head[m].t === "event")) {
    if (head[m].t === "event") isEvent = true;
    m++;
  }
  if (m >= head.length) return null;
  const w = head[m].t;
  if (head[m].k === "id" && TYPE_WORDS[w]) {
    let j = m + 1;
    if (w === "record" && (head[j]?.t === "class" || head[j]?.t === "struct")) j++;
    const nameTok = head[j];
    if (!nameTok || nameTok.k !== "id") return null;
    return { type: "type", kind: TYPE_WORDS[w], name: nameTok.t, line: nameTok.line };
  }
  if (head[m].t === "delegate" || isEvent) return null;
  if (scope === "namespace") return null; // only types live directly in a namespace
  // operators: public static Vec operator +(Vec a, Vec b) / implicit operator int(X x)
  for (let j = m; j < head.length; j++) {
    if (head[j].t === "(") break;
    if (head[j].k === "id" && head[j].t === "operator") {
      let op = "";
      for (let k = j + 1; k < head.length && head[k].t !== "("; k++) op += head[k].t;
      const name = `operator ${op}`;
      const conv = j > m && (head[j - 1].t === "implicit" || head[j - 1].t === "explicit") ? `${head[j - 1].t} ` : "";
      return { type: "member", kind: "method", name: conv + name, line: head[j].line };
    }
  }
  // methods / constructors: a top-level "(" preceded by a declared name (a
  // tuple return type's "(" is preceded by nothing, a call's by a qualifier)
  let depth = 0;
  let angle = 0;
  for (let j = m; j < head.length; j++) {
    const t = head[j].t;
    if (depth === 0 && t === "<") angle++;
    else if (depth === 0 && t === ">") angle = Math.max(0, angle - 1);
    else if (t === "(" || t === "[") {
      if (depth === 0 && angle === 0 && t === "(") {
        const mem = memberAt(head, j, m, scope === "type" ? typeName : null);
        if (mem) return { type: "member", ...mem };
      }
      depth++;
    } else if (t === ")" || t === "]") depth = Math.max(0, depth - 1);
  }
  if (head.some((t, j) => j >= m && t.t === "(")) return null;
  // properties and indexers: `Type Name {` / `Type Name =>`
  if (scope !== "type" || term === ";") return null;
  const last = head[head.length - 1];
  if (last.t === "]") {
    // indexer: Type this[int i]
    for (let j = head.length - 1; j > m; j--)
      if (head[j].t === "[" && head[j - 1].t === "this") return { type: "member", kind: "property", name: "this[]", line: head[j - 1].line };
    return null;
  }
  if (last.k !== "id" || NOT_NAMES.has(last.t) || MODIFIERS.has(last.t)) return null;
  let q = head.length - 2;
  let name = last.t;
  while (q - 1 >= m && head[q].t === "." && head[q - 1].k === "id") {
    name = `${head[q - 1].t}.${name}`;
    q -= 2;
  }
  if (q < m || !isTypeEnd(head[q])) return null;
  if (head[m].k !== "id" && head[m].t !== "(") return null;
  if (head[m].k === "id" && NOT_NAMES.has(head[m].t)) return null;
  return { type: "member", kind: "property", name, line: last.line };
}
