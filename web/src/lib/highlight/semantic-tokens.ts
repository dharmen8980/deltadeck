// The Dark+ option's stand-in for VS Code's semantic highlighting. TextMate Dark+/Light+ leave
// most identifiers (calls, imported names, variables, attribute access) at the default
// foreground; VS Code colours them from the language server. This recolours just those
// default-foreground identifiers from what is around them, in one pass per line. Pure, with no
// imports, so node tests can load it; render.ts wraps it in a transformer.

export type SemanticKind = "keyword" | "function" | "class" | "constant" | "variable";

export interface SemanticPalette {
  /** The theme's default foreground: only tokens in this colour are recoloured. */
  fg: string;
  colors: Record<SemanticKind, string>;
}

export const DARK_PLUS_SEMANTIC: SemanticPalette = {
  fg: "#d4d4d4",
  colors: { keyword: "#569cd6", function: "#dcdcaa", class: "#4ec9b0", constant: "#4fc1ff", variable: "#9cdcfe" },
};

export const LIGHT_PLUS_SEMANTIC: SemanticPalette = {
  fg: "#000000",
  colors: { keyword: "#0000ff", function: "#795e26", class: "#267f99", constant: "#0070c1", variable: "#001080" },
};

/**
 * Grammars whose plain text is code. Prose and data (markdown, yaml, json, shell, sql...) keep
 * their default-foreground text, as VS Code has no semantic colours for them either.
 */
export const SEMANTIC_LANGS: ReadonlySet<string> = new Set([
  "python", "typescript", "javascript", "tsx", "jsx", "go", "rust", "java", "kotlin", "scala",
  "c", "cpp", "csharp", "swift", "php", "ruby", "dart",
]);

/** The parts of a shiki token this reads and writes. */
export interface SemanticToken {
  content: string;
  offset: number;
  color?: string;
  htmlStyle?: Record<string, string>;
}

/** Where a theme's colour lives on a token: "color" (the inline colour) or a CSS variable. */
export interface SemanticSlot {
  key: string;
  palette: SemanticPalette;
}

const IDENT = /^[A-Za-z_$][\w$]*$/;
const WORDS = /[\w$]+|[^\w$]+/g;
const SELF = new Set(["self", "cls", "this"]);
const ALL_CAPS = /^_*[A-Z][A-Z0-9_]*$/;
const CAP_WORDS = /^[A-Z][a-zA-Z0-9]*$/;

/** What an identifier is, from its text and the nearest non-space characters around it. */
export function classifyIdentifier(word: string, before: string, after: string): SemanticKind {
  if (SELF.has(word)) return "keyword";
  const constant = word.length > 1 && ALL_CAPS.test(word) && /[A-Z]/.test(word);
  const capWords = !constant && CAP_WORDS.test(word);
  if (after === "(") {
    // A bare CapWords call constructs a class (Settings(), new Foo()); a qualified call
    // (logging.getLogger(), fmt.Println()) is a function or method.
    return capWords && before !== "." ? "class" : "function";
  }
  if (constant) return "constant";
  if (capWords) return "class";
  return "variable";
}

function slotColor(token: SemanticToken, key: string): string | undefined {
  return token.htmlStyle ? token.htmlStyle[key] : key === "color" ? token.color : undefined;
}

function setSlotColor(token: SemanticToken, key: string, color: string): void {
  if (token.htmlStyle) token.htmlStyle[key] = color;
  else if (key === "color") token.color = color;
}

function isPlain(token: SemanticToken, slot: SemanticSlot): boolean {
  return slotColor(token, slot.key)?.toLowerCase() === slot.palette.fg;
}

function piece(token: SemanticToken, content: string, at: number): SemanticToken {
  return {
    ...token,
    content,
    offset: token.offset + at,
    ...(token.htmlStyle ? { htmlStyle: { ...token.htmlStyle } } : {}),
  };
}

function prevChar(text: string, i: number): string {
  while (i > 0 && /\s/.test(text[i - 1])) i--;
  return i > 0 ? text[i - 1] : "";
}

function nextChar(text: string, i: number): string {
  while (i < text.length && /\s/.test(text[i])) i++;
  return i < text.length ? text[i] : "";
}

/**
 * One line's tokens with default-foreground identifiers recoloured per slot. Plain tokens are
 * split into word and non-word pieces; other tokens (strings, comments, keywords...) are kept
 * as they are.
 */
export function recolorLine<T extends SemanticToken>(line: T[], slots: SemanticSlot[]): T[] {
  if (!line.some((tok) => slots.some((s) => isPlain(tok, s)))) return line;
  const text = line.map((tok) => tok.content).join("");
  const out: T[] = [];
  let pos = 0;
  for (const tok of line) {
    const start = pos;
    pos += tok.content.length;
    const plain = slots.filter((s) => isPlain(tok, s));
    if (!plain.length || !/[A-Za-z_$]/.test(tok.content)) {
      out.push(tok);
      continue;
    }
    for (const m of tok.content.matchAll(WORDS)) {
      const at = m.index;
      const part = piece(tok, m[0], at) as T;
      if (IDENT.test(m[0])) {
        const kind = classifyIdentifier(m[0], prevChar(text, start + at), nextChar(text, start + at + m[0].length));
        for (const s of plain) setSlotColor(part, s.key, s.palette.colors[kind]);
      }
      out.push(part);
    }
  }
  return out;
}

export function recolorLines<T extends SemanticToken>(lines: T[][], slots: SemanticSlot[]): T[][] {
  return lines.map((line) => recolorLine(line, slots));
}
