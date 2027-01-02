// Syntax colours per code theme and scheme, matching the viewer's shiki themes (imported only
// inside the lazy editor chunk).

import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import type { Extension } from "@codemirror/state";
import { tags as t } from "@lezer/highlight";
import type { CodeTheme } from "@/lib/highlight/code-theme";
import { baseTheme } from "./base-theme";

// GitHub light (the viewer's github-light shiki theme)
const githubLight = HighlightStyle.define([
  { tag: [t.keyword, t.modifier, t.operatorKeyword, t.controlKeyword], color: "#cf222e" },
  { tag: [t.string, t.special(t.string), t.regexp], color: "#0a3069" },
  { tag: [t.number, t.bool, t.null, t.atom], color: "#0550ae" },
  { tag: [t.comment, t.lineComment, t.blockComment], color: "#6e7781", fontStyle: "italic" },
  { tag: [t.function(t.variableName), t.function(t.propertyName)], color: "#8250df" },
  { tag: [t.typeName, t.className, t.namespace], color: "#953800" },
  { tag: [t.propertyName, t.attributeName], color: "#0550ae" },
  { tag: [t.definition(t.variableName)], color: "#953800" },
  { tag: [t.tagName], color: "#116329" },
  { tag: t.heading, color: "#0550ae", fontWeight: "bold" },
  { tag: t.strong, fontWeight: "bold" },
  { tag: t.emphasis, fontStyle: "italic" },
  { tag: t.strikethrough, textDecoration: "line-through" },
  { tag: [t.link, t.url], color: "#0969da", textDecoration: "underline" },
  { tag: [t.monospace], color: "#953800" },
  { tag: [t.quote], color: "#57606a" },
  { tag: [t.meta, t.processingInstruction], color: "#6e7781" },
  { tag: t.inserted, color: "#116329" },
  { tag: t.deleted, color: "#82071e" },
  { tag: t.invalid, color: "#cf222e" },
]);

// GitHub dark (the viewer's github-dark shiki theme)
const githubDark = HighlightStyle.define([
  { tag: [t.keyword, t.modifier, t.operatorKeyword, t.controlKeyword], color: "#ff7b72" },
  { tag: [t.string, t.special(t.string), t.regexp], color: "#a5d6ff" },
  { tag: [t.number, t.bool, t.null, t.atom], color: "#79c0ff" },
  { tag: [t.comment, t.lineComment, t.blockComment], color: "#8b949e", fontStyle: "italic" },
  { tag: [t.function(t.variableName), t.function(t.propertyName)], color: "#d2a8ff" },
  { tag: [t.typeName, t.className, t.namespace], color: "#ffa657" },
  { tag: [t.propertyName, t.attributeName], color: "#79c0ff" },
  { tag: [t.definition(t.variableName)], color: "#ffa657" },
  { tag: [t.tagName], color: "#7ee787" },
  { tag: t.heading, color: "#79c0ff", fontWeight: "bold" },
  { tag: t.strong, fontWeight: "bold" },
  { tag: t.emphasis, fontStyle: "italic" },
  { tag: t.strikethrough, textDecoration: "line-through" },
  { tag: [t.link, t.url], color: "#58a6ff", textDecoration: "underline" },
  { tag: [t.monospace], color: "#ffa657" },
  { tag: [t.quote], color: "#8b949e" },
  { tag: [t.meta, t.processingInstruction], color: "#8b949e" },
  { tag: t.inserted, color: "#7ee787" },
  { tag: t.deleted, color: "#ffa198" },
  { tag: t.invalid, color: "#ff7b72" },
]);

// Dracula (as in VS Code; comments lifted to #7282b4 to read on --code-bg)
const dracula = HighlightStyle.define([
  { tag: [t.keyword, t.modifier, t.operatorKeyword, t.controlKeyword], color: "#ff79c6" },
  { tag: [t.string, t.special(t.string), t.regexp], color: "#f1fa8c" },
  { tag: [t.number, t.bool, t.null, t.atom, t.constant(t.variableName)], color: "#bd93f9" },
  { tag: [t.comment, t.lineComment, t.blockComment], color: "#7282b4", fontStyle: "italic" },
  { tag: [t.function(t.variableName), t.function(t.propertyName)], color: "#50fa7b" },
  { tag: [t.typeName, t.className, t.namespace, t.standard(t.variableName)], color: "#8be9fd" },
  { tag: [t.attributeName], color: "#ffb86c" },
  { tag: [t.local(t.variableName), t.special(t.variableName)], color: "#ffb86c", fontStyle: "italic" },
  { tag: [t.tagName], color: "#ff79c6" },
  { tag: t.heading, color: "#bd93f9", fontWeight: "bold" },
  { tag: t.strong, color: "#ffb86c", fontWeight: "bold" },
  { tag: t.emphasis, color: "#f1fa8c", fontStyle: "italic" },
  { tag: t.strikethrough, textDecoration: "line-through" },
  { tag: [t.link, t.url], color: "#8be9fd", textDecoration: "underline" },
  { tag: [t.monospace], color: "#50fa7b" },
  { tag: [t.quote], color: "#f1fa8c", fontStyle: "italic" },
  { tag: [t.meta, t.processingInstruction], color: "#7282b4" },
  { tag: t.inserted, color: "#50fa7b" },
  { tag: t.deleted, color: "#ff5555" },
  { tag: t.invalid, color: "#ff5555" },
]);

// VS Code Dark+
const darkPlus = HighlightStyle.define([
  { tag: [t.keyword, t.modifier, t.operatorKeyword, t.definitionKeyword, t.self], color: "#569cd6" },
  { tag: [t.controlKeyword, t.moduleKeyword], color: "#c586c0" },
  { tag: [t.string, t.special(t.string)], color: "#ce9178" },
  { tag: [t.regexp], color: "#d16969" },
  { tag: [t.number], color: "#b5cea8" },
  { tag: [t.bool, t.null, t.atom], color: "#569cd6" },
  { tag: [t.constant(t.variableName), t.standard(t.variableName)], color: "#4fc1ff" },
  { tag: [t.comment, t.lineComment, t.blockComment], color: "#6a9955" },
  {
    tag: [t.function(t.variableName), t.function(t.propertyName), t.function(t.definition(t.variableName))],
    color: "#dcdcaa",
  },
  { tag: [t.typeName, t.className, t.namespace], color: "#4ec9b0" },
  { tag: [t.variableName, t.propertyName, t.attributeName, t.definition(t.variableName)], color: "#9cdcfe" },
  { tag: [t.tagName], color: "#569cd6" },
  { tag: t.heading, color: "#569cd6", fontWeight: "bold" },
  { tag: t.strong, fontWeight: "bold" },
  { tag: t.emphasis, fontStyle: "italic" },
  { tag: t.strikethrough, textDecoration: "line-through" },
  { tag: [t.link, t.url], color: "#4fc1ff", textDecoration: "underline" },
  { tag: [t.monospace], color: "#ce9178" },
  { tag: [t.quote], color: "#6a9955" },
  { tag: [t.meta, t.processingInstruction], color: "#569cd6" },
  { tag: t.inserted, color: "#b5cea8" },
  { tag: t.deleted, color: "#ce9178" },
  { tag: t.invalid, color: "#f44747" },
]);

// VS Code Light+
const lightPlus = HighlightStyle.define([
  { tag: [t.keyword, t.modifier, t.operatorKeyword, t.definitionKeyword, t.self], color: "#0000ff" },
  { tag: [t.controlKeyword, t.moduleKeyword], color: "#af00db" },
  { tag: [t.string, t.special(t.string)], color: "#a31515" },
  { tag: [t.regexp], color: "#811f3f" },
  { tag: [t.number], color: "#098658" },
  { tag: [t.bool, t.null, t.atom], color: "#0000ff" },
  { tag: [t.constant(t.variableName), t.standard(t.variableName)], color: "#0070c1" },
  { tag: [t.comment, t.lineComment, t.blockComment], color: "#008000" },
  {
    tag: [t.function(t.variableName), t.function(t.propertyName), t.function(t.definition(t.variableName))],
    color: "#795e26",
  },
  { tag: [t.typeName, t.className, t.namespace], color: "#267f99" },
  { tag: [t.variableName, t.propertyName, t.attributeName, t.definition(t.variableName)], color: "#001080" },
  { tag: [t.tagName], color: "#800000" },
  { tag: t.heading, color: "#800000", fontWeight: "bold" },
  { tag: t.strong, fontWeight: "bold" },
  { tag: t.emphasis, fontStyle: "italic" },
  { tag: t.strikethrough, textDecoration: "line-through" },
  { tag: [t.link, t.url], color: "#0070c1", textDecoration: "underline" },
  { tag: [t.monospace], color: "#a31515" },
  { tag: [t.quote], color: "#008000" },
  { tag: [t.meta, t.processingInstruction], color: "#0000ff" },
  { tag: t.inserted, color: "#098658" },
  { tag: t.deleted, color: "#a31515" },
  { tag: t.invalid, color: "#cd3131" },
]);

const PALETTES: Record<CodeTheme, { light: [HighlightStyle, string]; dark: [HighlightStyle, string] }> = {
  default: { light: [githubLight, "var(--foreground)"], dark: [githubDark, "var(--foreground)"] },
  dracula: { light: [githubLight, "var(--foreground)"], dark: [dracula, "#f8f8f2"] },
  "dark-plus": { light: [lightPlus, "#000000"], dark: [darkPlus, "#d4d4d4"] },
};

export function themeExtension(dark: boolean, codeTheme: CodeTheme): Extension {
  const [style, fg] = PALETTES[codeTheme][dark ? "dark" : "light"];
  return [baseTheme(dark, fg), syntaxHighlighting(style)];
}
