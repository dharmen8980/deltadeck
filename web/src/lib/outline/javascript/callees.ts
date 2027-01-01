// JavaScript / TypeScript outline: recognizing calls and assignments by their callee or target:
// test suites and cases (describe / it / test, with .only / .each ...), component wrappers
// (memo / forwardRef), CommonJS exports and prototype members.

import type { SyntaxNode } from "@lezer/common";

export const TEST_SUITES = new Set(["describe", "suite", "context", "fdescribe", "xdescribe"]);
export const TEST_CASES = new Set(["it", "test", "specify", "fit", "xit", "bench"]);
const COMPONENT_WRAPPERS = new Set(["memo", "forwardRef", "observer"]);
/** How deep nested component wrappers are followed (memo(forwardRef(...))). */
const WRAPPER_DEPTH_MAX = 3;
/** How deep nested object literals are searched for methods. */
export const OBJECT_DEPTH_MAX = 4;
export const FUNCTION_NODES = new Set(["ArrowFunction", "FunctionExpression"]);

export function stringValue(text: string): string {
  const q = text[0];
  if ((q === '"' || q === "'" || q === "`") && text.endsWith(q) && text.length >= 2) return text.slice(1, -1);
  return text;
}

/** Skip a TypeScript type-argument wrapper: `memo<P>` -> `memo`. */
function unwrapInstantiation(node: SyntaxNode | null): SyntaxNode | null {
  return node && node.name === "InstantiationExpression" ? node.firstChild : node;
}

/** Modifiers allowed between a test function and its call: `it.only`, `test.describe.serial`, `it.each([..])`. */
const TEST_MODIFIERS = new Set([
  "each",
  "skip",
  "only",
  "todo",
  "concurrent",
  "sequential",
  "serial",
  "parallel",
  "fixme",
  "fails",
  "failing",
  "runIf",
  "skipIf",
  "describe",
]);

/**
 * A test call's callee: `describe.each([1])` / it.each`table` / test.describe.only
 * -> its base identifier and the properties after it. Null for anything else
 * (e.g. `context.log`, whose property is not a test modifier).
 */
export function testCallee(node: SyntaxNode | null, text: string): { base: string; props: string[] } | null {
  const props: string[] = [];
  while (node) {
    switch (node.name) {
      case "VariableName":
        return { base: text.slice(node.from, node.to), props: props.reverse() };
      case "MemberExpression": {
        const last = node.lastChild;
        if (!last || last.name !== "PropertyName") return null;
        const prop = text.slice(last.from, last.to);
        if (!TEST_MODIFIERS.has(prop)) return null;
        props.push(prop);
        node = node.firstChild;
        break;
      }
      case "CallExpression":
      case "TaggedTemplateExpression":
      case "InstantiationExpression":
        node = node.firstChild;
        break;
      default:
        return null;
    }
  }
  return null;
}

/** The last property of a callee (`React.memo` -> `memo`, `memo<P>` -> `memo`). */
function calleeLast(node: SyntaxNode | null, text: string): string | null {
  node = unwrapInstantiation(node);
  if (!node) return null;
  if (node.name === "VariableName") return text.slice(node.from, node.to);
  if (node.name === "MemberExpression") {
    const last = node.lastChild;
    return last && last.name === "PropertyName" ? text.slice(last.from, last.to) : null;
  }
  return null;
}

export function argFunction(args: SyntaxNode | null): SyntaxNode | null {
  for (let a = args?.firstChild ?? null; a; a = a.nextSibling) if (FUNCTION_NODES.has(a.name)) return a;
  return null;
}

/** The function a component wrapper wraps, also through nested ones: memo(forwardRef(fn)). */
export function wrappedFunction(call: SyntaxNode, text: string, depth = 0): SyntaxNode | null {
  const last = calleeLast(call.firstChild, text);
  if (!last || !COMPONENT_WRAPPERS.has(last)) return null;
  const args = call.getChild("ArgList");
  const fn = argFunction(args);
  if (fn || depth > WRAPPER_DEPTH_MAX) return fn;
  const inner = args?.getChild("CallExpression");
  return inner ? wrappedFunction(inner, text, depth + 1) : null;
}

/** `exports.x` / `module.exports.x` / `module.exports` / `A.prototype.x`: the name to list, or null. */
export function exportTarget(left: SyntaxNode, text: string): string | null {
  if (left.name !== "MemberExpression") return null;
  const src = text.slice(left.from, left.to).replace(/\s+/g, "");
  if (src === "module.exports") return "module.exports";
  const m = /^(?:module\.)?exports\.([\w$]+)$/.exec(src);
  if (m) return m[1];
  if (/^[\w$]+(?:\.[\w$]+)*\.prototype\.[\w$]+$/.test(src)) return src;
  return null;
}
