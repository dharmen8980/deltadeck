// Parsing and matching for scripts/check-requirements.mjs: turns one table cell of
// docs/requirements/*.md into references ({path, symbols} or {path, test}) and checks a symbol
// against a file's text. Format rules: docs/requirements/functional.md (intro list).

// Folders a Code / Defined-at path may be relative to (first existing wins; all are searched).
export const CODE_BASES = ["server/deltadeck", "web/src", "desktop/src", "", "scripts/bench"];
// Test folders by file name; anything else falls back to CODE_BASES.
export const TEST_BASES = [
  [/\.py$/, ["server/tests"]],
  [/\.test\.tsx?$/, ["web/test"]],
  [/\.test\.js$/, ["desktop/test"]],
  [/^smoke\.mjs$/, ["desktop/e2e"]],
].map(([re, bases]) => [re, [...bases, ""]]); // "" also allows a repo-relative test path

const EXT = /\.(py|tsx?|m?js|css|ya?ml|toml|json|sh|html|svg|md)$/;
const PATHLIKE = /^[\w.@*\-[\]]+(\/[\w.@*\-[\]{}]*)*\/?$/;
const ROUTE = /^((?:GET|POST|PUT|PATCH|DELETE|HEAD)(?:\/(?:GET|POST|PUT|PATCH|DELETE|HEAD))*)\s+(\/\S+)$/;
const IDENT = /^[A-Za-z_$][\w$]*$/;
const RANGE = /\s+…\s+/;

export const isPath = (tok) => PATHLIKE.test(tok) && (EXT.test(tok) || tok.endsWith("/") || tok.includes("*"));

const clean = (cell) =>
  cell.replace(/`/g, "").replace(/\\([_*|])/g, "$1").replace(/\s+=\s+/g, "; ").trim();

// Split on commas at paren depth 0.
function splitTop(text, sep = ",") {
  const out = [];
  let depth = 0;
  let cur = "";
  for (const ch of text) {
    if (ch === "(" || ch === "[") depth++;
    if (ch === ")" || ch === "]") depth = Math.max(0, depth - 1);
    if (ch === sep && depth === 0) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out.map((s) => s.trim()).filter(Boolean);
}

// "(a, b) (note)" -> "a, b": the first balanced group; later groups are notes.
function firstGroup(text) {
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === "(") depth++;
    if (text[i] === ")" && --depth === 0) return text.slice(1, i);
  }
  return text.slice(1);
}

const dropNotes = (text) => text.replace(/\s*\([^()]*\)/g, "").trim();

// "path (a, b)", "path a, b (note)", "path" -> [{path, symbols}]
export function codeRefs(cell) {
  const refs = [];
  for (const part of splitTop(clean(cell), ";")) {
    const m = part.match(/^(\S+)\s*(.*)$/);
    if (!m || !isPath(m[1])) continue;
    const [, path, rest] = m;
    let ref = { path, symbols: [] };
    refs.push(ref);
    if (!rest) continue;
    const group = rest.startsWith("(") ? firstGroup(rest) : null;
    const list = group !== null ? splitTop(group) : splitTop(dropNotes(rest));
    for (const tok of list) {
      if (isPath(tok.split(/\s/)[0]) && EXT.test(tok.split(/\s/)[0])) {
        ref = { path: tok.split(/\s/)[0], symbols: [] };
        refs.push(ref);
        const more = dropNotes(tok.slice(ref.path.length));
        if (more) ref.symbols.push(more);
      } else ref.symbols.push(tok);
    }
  }
  return refs;
}

const TEST_SPLIT = /[;,]\s+(?=::|[\w./-]+\.(?:py|test\.tsx?|test\.js|mjs)\b)/;

// "file::name, ::name; other.py::x (note)" -> [{path, test}] (a file with no name -> test null)
export function testRefs(cell) {
  const refs = [];
  let last = null;
  for (let item of clean(cell).split(TEST_SPLIT)) {
    item = item.trim().replace(/\s+\([^()]*\)$/, "").trim();
    const m = item.match(/^([\w./-]*)::(.+)$/);
    if (m) {
      const path = m[1] || last;
      if (!path) continue;
      last = path;
      refs.push({ path, test: m[2].trim() });
    } else {
      const head = item.split(/\s/)[0];
      if (isPath(head) && EXT.test(head) && !head.endsWith(".sh")) {
        last = head;
        refs.push({ path: head, test: null });
      }
    }
  }
  return refs;
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const hasIdent = (text, id) => new RegExp(`(?<![\\w$])${escape(id)}(?![\\w$])`).test(text);

// Python string constants (NAME = "lit" or NAME = OTHER + "lit"), so a route declared as
// @app.post(EDIT_PREFIX + "/mkdir") still matches "POST /api/edit/mkdir".
const CONSTS = new Map();
const EXPR = /^([A-Z_][A-Z0-9_]*)\s*=\s*((?:[A-Z_][A-Z0-9_]*|"[^"]*")(?:\s*\+\s*(?:[A-Z_][A-Z0-9_]*|"[^"]*"))*)/gm;

function evaluate(expr) {
  let out = "";
  for (const part of expr.split("+").map((p) => p.trim())) {
    if (part.startsWith('"')) out += part.slice(1, -1);
    else if (CONSTS.has(part)) out += CONSTS.get(part);
    else return null;
  }
  return out;
}

export function learnConstants(texts) {
  const pending = texts.flatMap((t) => [...t.matchAll(EXPR)].map((m) => [m[1], m[2]]));
  for (let pass = 0; pass < 4; pass++) {
    for (const [name, expr] of pending) {
      const v = evaluate(expr);
      if (v !== null) CONSTS.set(name, v);
    }
  }
}

function routeIn(text, path) {
  if (text.includes(`"${path}"`)) return true;
  const uses = /\b([A-Z_][A-Z0-9_]*)(?:\s*\+\s*"([^"]*)")?/g;
  for (const m of text.matchAll(uses)) {
    const value = CONSTS.get(m[1]);
    if (value === undefined) continue;
    if (value + (m[2] ?? "") === path) return true;
    // a local helper that adds the prefix: get = ...(EDIT_PREFIX + p); @get("/trash")
    if (path.startsWith(value + "/") && text.includes(`("${path.slice(value.length)}"`)) return true;
  }
  return false;
}

// One symbol token -> "ok" | "missing" | "note" (free text that names no symbol).
export function matchSymbol(text, tok) {
  tok = tok.trim();
  if (RANGE.test(tok)) {
    const res = tok.split(RANGE).map((t) => matchSymbol(text, t));
    return res.includes("missing") ? "missing" : res.includes("ok") ? "ok" : "note";
  }
  const route = tok.match(ROUTE);
  if (route) return routeIn(text, route[2]) ? "ok" : "missing";
  const section = tok.match(/^\[[^\]]+\]/);
  if (section) return text.includes(section[0]) ? "ok" : "missing";
  if (tok.startsWith("@")) return text.includes(tok) ? "ok" : "missing";
  const colon = tok.match(/^([\w$.]+):\s+(.*)$/);
  if (colon) {
    const head = matchSymbol(text, colon[1]);
    const tail = ROUTE.test(colon[2]) ? matchSymbol(text, colon[2]) : "note";
    return head === "missing" || tail === "missing" ? "missing" : "ok";
  }
  if (/^[A-Za-z_$][\w$*]*$/.test(tok) && tok.includes("*")) {
    const glob = tok.split("*").map(escape).join("[\\w$]*");
    return new RegExp(`(?<![\\w$])${glob}`).test(text) ? "ok" : "missing";
  }
  if (/^\.[A-Za-z_$][\w$]*$/.test(tok)) return hasIdent(text, tok.slice(1)) ? "ok" : "missing";
  if (/^\/[\w/-]+$/.test(tok)) return text.includes(`"${tok}`) ? "ok" : "missing";
  if (/^[\w$]+(\.[\w$]+)+$/.test(tok)) {
    return tok.split(".").every((p) => hasIdent(text, p)) ? "ok" : "missing";
  }
  if (IDENT.test(tok)) return hasIdent(text, tok) ? "ok" : "missing";
  if (/^[\w-]+$/.test(tok)) return text.includes(tok) ? "ok" : "missing";
  // several identifiers ("useWindowEvent FIND_EVENT"): each must appear
  const words = tok.split(/\s+/);
  if (words.length > 1 && words.every((w) => IDENT.test(w))) {
    return words.every((w) => hasIdent(text, w)) ? "ok" : "missing";
  }
  return "note";
}

// A test name: the whole string (or its prefix before a trailing "…") must appear in the file.
// A name whose "; ..." tail is a note (cells separate items with ";") also matches on its head.
export function matchTest(text, name) {
  const heads = [name, name.replace(/\s+\(.*$/, ""), name.split(/;\s+/)[0]];
  return heads.some((h) => {
    const base = h.replace(/\s+\([^()]*\)$/, "").replace(/\s*(…|\.\.\.)$/, "").trim();
    return IDENT.test(base) ? hasIdent(text, base) : text.includes(base);
  });
}
