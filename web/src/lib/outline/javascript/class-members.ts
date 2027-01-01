// JavaScript / TypeScript outline: the members of classes and of object literals.

import type { SyntaxNode } from "@lezer/common";
import type { OutlineSymbol, SymbolKind } from "../common.ts";
import { OBJECT_DEPTH_MAX, stringValue } from "./callees.ts";
import type { JsContext } from "./context.ts";

/** Methods, accessors, constructors and function-valued fields of a class. */
export function classBody(ctx: JsContext, cls: SyntaxNode, into: OutlineSymbol[]): void {
  const cb = cls.getChild("ClassBody");
  if (!cb) return;
  for (let m = cb.firstChild; m; m = m.nextSibling) {
    ctx.budget.tick();
    if (m.name === "MethodDeclaration") {
      const nameNode =
        m.getChild("PropertyDefinition") ??
        m.getChild("PrivatePropertyDefinition") ??
        m.getChild("String") ??
        m.getChild("Number");
      let name: string;
      let at: SyntaxNode;
      if (nameNode) {
        name = nameNode.name === "String" ? stringValue(ctx.slice(nameNode)) : ctx.slice(nameNode);
        at = nameNode;
      } else {
        const open = m.getChild("[");
        const close = m.getChild("]");
        if (!open || !close) continue;
        name = ctx.text.slice(open.from, close.to);
        at = open;
      }
      const kind: SymbolKind =
        name === "constructor" ? "constructor" : m.getChild("get") ? "getter" : m.getChild("set") ? "setter" : "method";
      const sym = ctx.make(name, kind, at, m);
      into.push(sym);
      ctx.body(m, sym.children);
    } else if (m.name === "PropertyDeclaration") {
      const nameNode = m.getChild("PropertyDefinition") ?? m.getChild("PrivatePropertyDefinition");
      const fn = m.getChild("ArrowFunction") ?? m.getChild("FunctionExpression");
      if (!nameNode || !fn) continue;
      const sym = ctx.make(ctx.slice(nameNode), "method", nameNode, m);
      into.push(sym);
      ctx.body(fn, sym.children);
    }
  }
}

/** Methods of an object literal; nested objects with methods too (Vue's `methods: { save() {} }`). */
export function objectMembers(ctx: JsContext, obj: SyntaxNode, depth = 0): OutlineSymbol[] {
  const methods: OutlineSymbol[] = [];
  for (let p = obj.firstChild; p; p = p.nextSibling) {
    ctx.budget.tick();
    if (p.name !== "Property") continue;
    const pn = p.getChild("PropertyDefinition") ?? p.getChild("PropertyName") ?? p.getChild("String");
    if (!pn) continue;
    const pname = pn.name === "String" ? stringValue(ctx.slice(pn)) : ctx.slice(pn);
    const kind: SymbolKind = p.getChild("get") ? "getter" : p.getChild("set") ? "setter" : "method";
    if (p.getChild("ParamList")) {
      const sym = ctx.make(pname, kind, pn, p);
      methods.push(sym);
      ctx.body(p, sym.children);
      continue;
    }
    const fn = p.getChild("ArrowFunction") ?? p.getChild("FunctionExpression");
    if (fn) {
      const sym = ctx.make(pname, "method", pn, p);
      methods.push(sym);
      ctx.body(fn, sym.children);
      continue;
    }
    const inner = depth < OBJECT_DEPTH_MAX ? p.getChild("ObjectExpression") : null;
    const children = inner ? objectMembers(ctx, inner, depth + 1) : [];
    if (children.length) {
      const sym = ctx.make(pname, "property", pn, p);
      sym.children = children;
      methods.push(sym);
    }
  }
  return methods;
}
