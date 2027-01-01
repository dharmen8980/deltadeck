// Rows of a table of contents (document headings, code symbols): which are shown when folded or
// filtered, and where the active row lands. No imports: unit tested with node --test.

export interface TocHeading {
  id: string;
  text: string;
  level: number;
  /** short label shown before the text (e.g. the kind of a code symbol) */
  badge?: string;
  badgeTitle?: string;
  /** tooltip; defaults to the text */
  title?: string;
}

/** Rows rendered at first (a large file can have tens of thousands of symbols); more on request. */
export const TOC_ROWS_STEP = 500;
/** "Show more" adds this many steps at once. */
export const TOC_MORE_STEPS = 4;

/** The lowest level (the outermost rows): indentation is counted from it. */
export function minLevelOf(headings: readonly TocHeading[]): number {
  let m = Infinity;
  for (const h of headings) if (h.level < m) m = h.level;
  return m;
}

/** Index of each heading's parent (the nearest earlier heading with a lower level), or -1. */
export function parentsOf(headings: readonly TocHeading[]): number[] {
  const parents: number[] = [];
  const stack: number[] = [];
  headings.forEach((h, i) => {
    while (stack.length && headings[stack[stack.length - 1]].level >= h.level) stack.pop();
    parents.push(stack.length ? stack[stack.length - 1] : -1);
    stack.push(i);
  });
  return parents;
}

/**
 * Which rows are shown: with a query (case-insensitive), the matches and their parents;
 * otherwise everything not inside a collapsed parent.
 */
export function shownRows(
  headings: readonly TocHeading[],
  parents: readonly number[],
  query: string,
  collapsed: ReadonlySet<string>,
): boolean[] {
  const vis = new Array<boolean>(headings.length).fill(!query);
  if (query) {
    const q = query.toLowerCase();
    headings.forEach((h, i) => {
      if (!h.text.toLowerCase().includes(q)) return;
      for (let j = i; j !== -1 && !vis[j]; j = parents[j]) vis[j] = true;
    });
  } else if (collapsed.size) {
    headings.forEach((_, i) => {
      for (let p = parents[i]; p !== -1; p = parents[p])
        if (collapsed.has(headings[p].id)) {
          vis[i] = false;
          break;
        }
    });
  }
  return vis;
}

/** A folded-away active row lights up its nearest shown parent (null: none is shown). */
export function activeShownId(
  headings: readonly TocHeading[],
  parents: readonly number[],
  shown: readonly boolean[],
  active: string,
): string | null {
  let i = headings.findIndex((h) => h.id === active);
  while (i !== -1 && !shown[i]) i = parents[i];
  return i === -1 ? null : headings[i].id;
}

/** The row at `i` has children (the next row is deeper). */
export const hasChildren = (headings: readonly TocHeading[], i: number): boolean =>
  i + 1 < headings.length && headings[i + 1].level > headings[i].level;
