// C# outline, by rules over a small tokenizer (no grammar): namespaces (block
// and file-scoped), classes, structs, interfaces, records and enums, with
// their methods, constructors, operators, properties, indexers and nested
// types. Comments, strings (regular, verbatim, interpolated, raw), char
// literals and preprocessor lines are skipped, so braces inside them do not
// count. Member bodies are skipped whole, so statements, calls, control flow
// and lambdas are never listed. A member is a declaration only when a type
// precedes its name (or it is named like its class: a constructor).
// Heuristic: unusual code (e.g. #if branches with unbalanced braces) can
// confuse it. The line is the line of the name, not of the [attributes].

import { Budget, cleanName, NO_BUDGET, type OutlineSymbol } from "../common.ts";
import { classify, type Scope } from "./declarations.ts";
import { ASSIGN, OPEN } from "./keywords.ts";
import { tokenize, type Tok } from "./tokenize.ts";

export function outlineCSharp(text: string, budget: Budget = NO_BUDGET): OutlineSymbol[] {
  const toks = tokenize(text, budget);
  const n = toks.length;
  let i = 0;

  /** Index just past the group opened at `j` (balanced (), [], {}). */
  const skipGroup = (j: number): number => {
    const stack: string[] = [];
    for (; j < n; j++) {
      budget.tick();
      const t = toks[j].t;
      if (toks[j].k !== "p") continue;
      if (OPEN[t]) stack.push(OPEN[t]);
      else if (t === ")" || t === "]" || t === "}") {
        // tolerate mismatches: pop until the matching opener
        while (stack.length && stack[stack.length - 1] !== t) stack.pop();
        stack.pop();
        if (!stack.length) return j + 1;
      }
    }
    return n;
  };

  /** Skip to just past the next `;` that is not nested (an initializer or expression body). */
  const skipStatement = (j: number): number => {
    while (j < n) {
      const t = toks[j];
      if (t.k === "p" && OPEN[t.t]) {
        j = skipGroup(j);
        continue;
      }
      if (t.k === "p" && t.t === "}") return j; // leave the scope's brace to the scope
      j++;
      if (t.k === "p" && t.t === ";") return j;
    }
    return n;
  };

  const parseScope = (scope: Scope, typeName: string | null, into: OutlineSymbol[]) => {
    let out = into;
    while (i < n) {
      budget.tick();
      const head: Tok[] = [];
      let term = "";
      let assigned = false;
      while (i < n) {
        const tk = toks[i];
        if (tk.k === "p") {
          if (tk.t === "{" || tk.t === ";" || tk.t === "}" || tk.t === "=>") {
            term = tk.t;
            break;
          }
          if (ASSIGN.has(tk.t)) {
            assigned = true;
            break;
          }
          if (tk.t === "(" || tk.t === "[") {
            const end = skipGroup(i);
            for (let j = i; j < end; j++) head.push(toks[j]);
            i = end;
            continue;
          }
        }
        head.push(tk);
        i++;
      }
      if (i >= n) return;
      if (assigned) {
        i = skipStatement(i);
        continue;
      }
      if (term === "}") return; // the caller consumes it
      const termTok = toks[i];
      const decl = head.length ? classify(head, scope, typeName, term) : null;
      const sym: OutlineSymbol | null = decl ? { name: cleanName(decl.name), kind: decl.type === "namespace" ? "namespace" : decl.kind, line: decl.line, children: [] } : null;
      if (sym) out.push(sym);
      if (term === ";") {
        i++;
        if (decl?.type === "namespace" && scope === "file") {
          out = sym!.children; // file-scoped namespace: runs to the end of the file
          sym!.endLine = toks[n - 1].line;
        } else if (sym) sym.endLine = termTok.line;
        continue;
      }
      if (term === "=>") {
        i = skipStatement(i + 1);
        if (sym) sym.endLine = toks[Math.max(0, i - 1)].line;
        continue;
      }
      // term === "{"
      if (decl?.type === "namespace" || (decl?.type === "type" && decl.kind !== "enum")) {
        i++;
        parseScope(decl.type === "namespace" ? "namespace" : "type", decl.type === "type" ? decl.name : null, sym!.children);
        if (i < n) {
          sym!.endLine = toks[i].line;
          i++; // "}"
        }
      } else {
        const end = skipGroup(i);
        if (sym) sym.endLine = toks[Math.max(0, end - 1)].line;
        i = end;
      }
    }
  };

  const out: OutlineSymbol[] = [];
  while (i < n) {
    parseScope("file", null, out);
    i++; // a stray "}" at file level
  }
  return out;
}
