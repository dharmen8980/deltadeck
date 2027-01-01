// JavaScript / TypeScript outline: the Lezer parser of each dialect (JSX / TS / TSX), made once.

import { parser as baseParser } from "@lezer/javascript";
import type { LRParser } from "@lezer/lr";

/** Which dialect: by file extension. */
export type JsVariant = "js" | "jsx" | "ts" | "tsx";

const parsers = new Map<JsVariant, LRParser>();

export function parserFor(variant: JsVariant = "js"): LRParser {
  let p = parsers.get(variant);
  if (!p) {
    const dialect = variant === "ts" ? "ts" : variant === "tsx" ? "ts jsx" : variant === "jsx" ? "jsx" : "";
    p = dialect ? baseParser.configure({ dialect }) : baseParser;
    parsers.set(variant, p);
  }
  return p;
}
