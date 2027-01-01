// JavaScript / TypeScript outline (Lezer, with the JSX / TS / TSX dialects):
// classes and their methods, getters, setters, constructors and
// function-valued fields; function declarations; const/let/var bound to an
// arrow or function expression (also through memo()/forwardRef()); object
// literals with methods; `export default`; interfaces, type aliases, enums,
// namespaces; and describe()/it()/test() blocks with their name. Calls and
// callbacks themselves are not listed, but declarations inside them are.
// TypeScript overload signatures are folded into one entry (the first line).
//
// The steps: parser.ts (dialects), statements.ts (declarations), class-members.ts (class and
// object members), callees.ts (tests, component wrappers, exports).

import type { Tree } from "@lezer/common";
import { Budget, NO_BUDGET, parseWithBudget, type OutlineSymbol } from "../common.ts";
import { createContext, type JsContext } from "./context.ts";
import { parserFor, type JsVariant } from "./parser.ts";
import { visit } from "./statements.ts";

export { parserFor, type JsVariant };

export function extract(tree: Tree, text: string, budget: Budget = NO_BUDGET, variant: JsVariant = "js"): OutlineSymbol[] {
  const ts = variant === "ts" || variant === "tsx";
  const ctx: JsContext = createContext(text, budget, (block, into) => visit(ctx, block, into));
  const out: OutlineSymbol[] = [];
  visit(ctx, tree.topNode, out);
  if (ts) foldOverloads(out);
  return out;
}

/** Fold `f(a: string): void; f(a: any) {}` (same name and kind, adjacent) into the first entry, at every level. */
function foldOverloads(list: OutlineSymbol[]): void {
  for (const s of list) foldOverloads(s.children);
  for (let i = list.length - 1; i > 0; i--) {
    const a = list[i - 1];
    const b = list[i];
    if (
      a.name === b.name &&
      a.kind === b.kind &&
      (a.kind === "function" || a.kind === "method" || a.kind === "constructor")
    ) {
      a.endLine = Math.max(a.endLine ?? a.line, b.endLine ?? b.line);
      a.children = a.children.concat(b.children);
      list.splice(i, 1);
    }
  }
}

export function outlineJavaScript(text: string, variant: JsVariant = "js", budget: Budget = NO_BUDGET): OutlineSymbol[] {
  return extract(parseWithBudget(parserFor(variant), text, budget), text, budget, variant);
}
