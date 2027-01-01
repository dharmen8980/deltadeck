// JavaScript / TypeScript outline: what the extraction steps share for one file.

import type { SyntaxNode } from "@lezer/common";
import { nodeHelpers, type Budget, type OutlineSymbol, type SymbolKind } from "../common.ts";

export interface JsContext {
  text: string;
  budget: Budget;
  /** the source text of a node */
  slice(n: SyntaxNode): string;
  /** a symbol named `name` at the line of `at`, ending with `whole` */
  make(name: string, kind: SymbolKind, at: SyntaxNode, whole: SyntaxNode): OutlineSymbol;
  /** Symbols of a function's body (nested declarations). */
  body(fn: SyntaxNode, into: OutlineSymbol[]): void;
}

/** `visit` lists the declarations inside a block (statements.ts; passed in to keep the imports one-way). */
export function createContext(
  text: string,
  budget: Budget,
  visit: (block: SyntaxNode, into: OutlineSymbol[]) => void,
): JsContext {
  const { slice, make } = nodeHelpers(text);
  return {
    text,
    budget,
    slice,
    make,
    body(fn, into) {
      const block = fn.getChild("Block");
      if (block) visit(block, into);
    },
  };
}
