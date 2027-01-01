// Reading the hast nodes react-markdown hands its components (markdown-components.tsx).
// No "@/" imports: unit tested with node --test.

export interface HastLike {
  type: string;
  value?: string;
  tagName?: string;
  properties?: Record<string, unknown>;
  children?: HastLike[];
}

export function hastText(node: HastLike | undefined): string {
  if (!node) return "";
  if (node.type === "text") return node.value ?? "";
  return (node.children ?? []).map(hastText).join("");
}

/** "Changed since viewed" attribute of a top-level block (see lib/diff/rehype-change-marks.ts). */
export function changeAttrs(node: HastLike | undefined): { "data-change": string; "data-change-lines"?: string } | null {
  const change = node?.properties?.dataChange;
  if (change == null) return null;
  const lines = node?.properties?.dataChangeLines;
  return { "data-change": String(change), ...(lines == null ? {} : { "data-change-lines": String(lines) }) };
}

/** The fence language of a <code> element (its `language-*` class), or "". */
export function codeLang(node: HastLike | undefined): string {
  const cls = node?.properties?.className;
  const list = Array.isArray(cls) ? cls.map(String) : typeof cls === "string" ? cls.split(/\s+/) : [];
  const l = list.find((c) => c.startsWith("language-"));
  return l ? l.slice("language-".length) : "";
}
