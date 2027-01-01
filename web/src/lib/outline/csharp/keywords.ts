// C# outline: the word and punctuation tables of the tokenizer and of the declaration rules.

import type { SymbolKind } from "../common.ts";

export const ID_START = /[\p{L}_@]/u;
export const ID_PART = /[\p{L}\p{N}_]/u;
/** A char literal is looked for within this many characters of its quote ('\u0041' is 8). */
export const CHAR_LITERAL_SCAN = 12;
/** The string prefixes ($, @, $@, @$, $$...) are looked for within this many characters. */
export const STRING_PREFIX_SCAN = 6;
export const PUNCT2 = new Set(["=>", "==", "!=", "<=", "+=", "-=", "*=", "/=", "%=", "&=", "|=", "^=", "??", "?.", "::", "->", "++", "--", "&&", "||"]);

export const MODIFIERS = new Set([
  "public", "private", "protected", "internal", "static", "readonly", "sealed", "abstract", "virtual",
  "override", "extern", "unsafe", "new", "partial", "async", "const", "volatile", "ref", "required", "file",
]);
export const TYPE_WORDS: Record<string, SymbolKind> = {
  class: "class",
  struct: "struct",
  interface: "interface",
  enum: "enum",
  record: "record",
};
/** Words that can never be a member name or a return type. */
export const NOT_NAMES = new Set([
  "if", "else", "for", "foreach", "while", "do", "switch", "case", "default", "catch", "try", "finally", "using",
  "lock", "fixed", "checked", "unchecked", "return", "throw", "yield", "await", "goto", "break", "continue",
  "nameof", "typeof", "sizeof", "stackalloc", "when", "in", "is", "as", "out", "var", "base", "this", "new",
  "namespace", "delegate", "event", "operator", "where", "select", "from", "let", "get", "set", "init", "add",
  "remove", "true", "false", "null",
]);
export const ASSIGN = new Set(["=", "+=", "-=", "*=", "/=", "%=", "&=", "|=", "^=", "??="]);
export const OPEN: Record<string, string> = { "(": ")", "[": "]", "{": "}" };
