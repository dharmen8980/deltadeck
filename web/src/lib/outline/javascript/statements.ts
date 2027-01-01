// JavaScript / TypeScript outline: the declarations among a node's children (functions, classes,
// bindings, TS types and namespaces, exports, test blocks), and what a bound value makes a symbol.

import type { SyntaxNode } from "@lezer/common";
import type { OutlineSymbol, SymbolKind } from "../common.ts";
import { argFunction, exportTarget, FUNCTION_NODES, stringValue, TEST_CASES, TEST_SUITES, testCallee, wrappedFunction } from "./callees.ts";
import { classBody, objectMembers } from "./class-members.ts";
import type { JsContext } from "./context.ts";

/** The declarations among `node`'s children; anything else is searched for nested ones. */
export function visit(ctx: JsContext, node: SyntaxNode, into: OutlineSymbol[], exportDefault = false): void {
  for (let ch = node.firstChild; ch; ch = ch.nextSibling) {
    ctx.budget.tick();
    if (!declaration(ctx, ch, into, exportDefault) && ch.firstChild) visit(ctx, ch, into);
  }
}

/** One child: true when it was handled (and is not searched further). */
function declaration(ctx: JsContext, ch: SyntaxNode, into: OutlineSymbol[], exportDefault: boolean): boolean {
  switch (ch.name) {
    case "ExportDeclaration":
      exportDeclaration(ctx, ch, into);
      return true;
    case "AmbientDeclaration":
      visit(ctx, ch, into, exportDefault);
      return true;
    case "FunctionDeclaration":
    case "AmbientFunctionDeclaration": {
      const nameNode = ch.getChild("VariableDefinition");
      if (!nameNode && !exportDefault) return true;
      const sym = ctx.make(nameNode ? ctx.slice(nameNode) : "default", "function", nameNode ?? ch.getChild("function") ?? ch, ch);
      into.push(sym);
      ctx.body(ch, sym.children);
      return true;
    }
    case "ClassDeclaration":
      classDeclaration(ctx, ch, into, exportDefault);
      return true;
    case "InterfaceDeclaration":
    case "TypeAliasDeclaration":
    case "EnumDeclaration": {
      const nameNode = ch.getChild("TypeDefinition");
      if (!nameNode) return true;
      const kind: SymbolKind =
        ch.name === "InterfaceDeclaration" ? "interface" : ch.name === "EnumDeclaration" ? "enum" : "type";
      into.push(ctx.make(ctx.slice(nameNode), kind, nameNode, ch));
      return true;
    }
    case "NamespaceDeclaration":
      namespaceDeclaration(ctx, ch, into);
      return true;
    case "VariableDeclaration":
      for (let v = ch.firstChild; v; v = v.nextSibling) {
        if (v.name !== "VariableDefinition") continue;
        let value = v.nextSibling;
        if (value?.name === "TypeAnnotation") value = value.nextSibling;
        if (value?.name !== "Equals") continue;
        value = value.nextSibling;
        // Not a definition itself: still look inside, e.g. useMemo(() => { function f() {} }).
        if (value && !bound(ctx, v, value, ch, into)) visit(ctx, value, into);
      }
      return true;
    case "CallExpression":
      return testCall(ctx, ch, into);
    case "AssignmentExpression": {
      // CommonJS / prototype definitions: exports.handler = async () => {}, module.exports = {...}
      const left = ch.firstChild;
      const eq = ch.getChild("Equals");
      const name = left && eq ? exportTarget(left, ctx.text) : null;
      const value = eq?.nextSibling ?? null;
      return Boolean(name && left && value && bound(ctx, left, value, ch, into, name));
    }
    default:
      return false;
  }
}

function exportDeclaration(ctx: JsContext, ch: SyntaxNode, into: OutlineSymbol[]): void {
  const def = ch.getChild("default");
  const fn = def && (ch.getChild("ArrowFunction") ?? ch.getChild("FunctionExpression"));
  const cls = def && ch.getChild("ClassExpression");
  const obj = def && ch.getChild("ObjectExpression");
  if (def && obj && bound(ctx, def, obj, ch, into, "default")) return;
  if (def && fn) {
    const sym = ctx.make("default", "function", def, ch);
    into.push(sym);
    ctx.body(fn, sym.children);
  } else if (def && cls) {
    const sym = ctx.make("default", "class", def, ch);
    into.push(sym);
    classBody(ctx, cls, sym.children);
  } else visit(ctx, ch, into, Boolean(def));
}

function classDeclaration(ctx: JsContext, ch: SyntaxNode, into: OutlineSymbol[], exportDefault: boolean): void {
  let nameNode = ch.getChild("VariableDefinition");
  if (nameNode && nameNode.from === nameNode.to) nameNode = null; // error recovery: an empty name
  // `export default class extends Base {`: the parser may take `Base` for the name (after an error node)
  for (let k = ch.firstChild; nameNode && k && k.from < nameNode.from; k = k.nextSibling)
    if (k.type.isError && /\bextends\b/.test(ctx.slice(k))) nameNode = null;
  if (!nameNode) {
    // also `export default class {` (the parser gives up on the body) or a decorator it could not attach
    if (!exportDefault) return;
    const sym = ctx.make("default", "class", ch.getChild("class") ?? ch, ch);
    into.push(sym);
    classBody(ctx, ch, sym.children);
    return;
  }
  const sym = ctx.make(ctx.slice(nameNode), "class", nameNode, ch);
  into.push(sym);
  classBody(ctx, ch, sym.children);
}

function namespaceDeclaration(ctx: JsContext, ch: SyntaxNode, into: OutlineSymbol[]): void {
  const nameNode = ch.getChild("VariableDefinition") ?? ch.getChild("String");
  const block = ch.getChild("Block");
  if (!nameNode) return;
  const name = ctx.text.slice(nameNode.from, block ? block.from : nameNode.to);
  const kw = ch.getChild("module") ? "module" : "namespace";
  const sym = ctx.make(nameNode.name === "String" ? stringValue(name.trim()) : name, kw === "module" ? "module" : "namespace", nameNode, ch);
  into.push(sym);
  if (block) visit(ctx, block, sym.children);
}

/** A value bound to a name: emit a symbol if it is function-like, a class or an object with methods. */
function bound(
  ctx: JsContext,
  nameNode: SyntaxNode,
  value: SyntaxNode | null,
  whole: SyntaxNode,
  into: OutlineSymbol[],
  name = ctx.slice(nameNode),
): boolean {
  if (!value) return false;
  if (FUNCTION_NODES.has(value.name)) {
    const sym = ctx.make(name, "function", nameNode, whole);
    into.push(sym);
    ctx.body(value, sym.children);
    return true;
  }
  if (value.name === "ClassExpression") {
    const sym = ctx.make(name, "class", nameNode, whole);
    into.push(sym);
    classBody(ctx, value, sym.children);
    return true;
  }
  if (value.name === "CallExpression") {
    const fn = wrappedFunction(value, ctx.text);
    if (fn) {
      const sym = ctx.make(name, "function", nameNode, whole);
      into.push(sym);
      ctx.body(fn, sym.children);
      return true;
    }
    return false;
  }
  if (value.name === "ObjectExpression") {
    const methods = objectMembers(ctx, value);
    if (!methods.length) return false;
    const sym = ctx.make(name, "variable", nameNode, whole);
    sym.children = methods;
    into.push(sym);
    return true;
  }
  return false;
}

/** describe() / it() / test() and their variants: a suite or test named by its first argument. */
function testCall(ctx: JsContext, call: SyntaxNode, into: OutlineSymbol[]): boolean {
  const callee = testCallee(call.firstChild, ctx.text);
  if (!callee) return false;
  const { base, props } = callee;
  const suite = TEST_SUITES.has(base) || props.includes("describe");
  if (!suite && !TEST_CASES.has(base)) return false;
  const args = call.getChild("ArgList");
  const first = args?.firstChild?.nextSibling; // after "("
  if (!first || first.name === ")") return false;
  const fn = argFunction(args);
  let label: string;
  if (first.name === "String" || first.name === "TemplateString") label = stringValue(ctx.slice(first));
  // describe(MyClass, () => {}): a name, but only with a callback
  else if (fn && suite && (first.name === "VariableName" || first.name === "MemberExpression")) label = ctx.slice(first);
  else return false;
  // mocha's `context(...)`: also a common variable name, so only with a callback
  if (base === "context" && !fn) return false;
  const sym = ctx.make(label, suite ? "suite" : "test", call, call);
  into.push(sym);
  if (fn) ctx.body(fn, sym.children);
  return true;
}
