// Indentation and tab widths. No imports: shared by tested lib modules.

/** How far a tab indents, when comparing indentation (a tab counts 4 spaces). */
export const TAB_INDENT_WIDTH = 4;
/** Tab stops when laying out columns in a monospace font (every 8 columns). */
export const TAB_COLUMN_WIDTH = 8;

/** Leading whitespace width (a tab counts TAB_INDENT_WIDTH). */
export function indentWidth(line: string): number {
  let w = 0;
  for (const c of line) {
    if (c === " ") w++;
    else if (c === "\t") w += TAB_INDENT_WIDTH;
    else break;
  }
  return w;
}
