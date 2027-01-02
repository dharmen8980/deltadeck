// Pure (no DOM, no React, no "@/" value imports): unit tested with node --test.
import type { FileEntry, TreeResponse } from "../api/types/files.ts";
import { basename, dirname } from "./paths.ts";

export interface DirNode {
  path: string;
  name: string;
  dirs: DirNode[];
  files: FileEntry[];
  /** Max mtime of all descendants (0 if empty). */
  mtime: number;
  fileCount: number;
  /** git ignores it (or a folder above it); shown dimmed */
  ignored?: boolean;
}

/** Visible git-ignored rows: dimmed, with this note in their title. */
export const IGNORED_CLASS = "opacity-60";
export const IGNORED_NOTE = "ignored by git";

export type SortMode = "name" | "mtime";

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

export function buildTree(tree: TreeResponse): DirNode {
  const root: DirNode = { path: "", name: "", dirs: [], files: [], mtime: 0, fileCount: 0 };
  const byPath = new Map<string, DirNode>([["", root]]);
  const ensure = (path: string): DirNode => {
    const hit = byPath.get(path);
    if (hit) return hit;
    const parent = ensure(dirname(path));
    const node: DirNode = { path, name: basename(path), dirs: [], files: [], mtime: 0, fileCount: 0 };
    parent.dirs.push(node);
    byPath.set(path, node);
    return node;
  };
  for (const d of tree.dirs) if (d) ensure(d);
  for (const d of tree.ignored_dirs ?? []) {
    const node = d ? byPath.get(d) : undefined;
    if (node) node.ignored = true;
  }
  for (const f of tree.files) ensure(dirname(f.path)).files.push(f);
  const finish = (n: DirNode) => {
    let m = 0;
    let c = 0;
    for (const f of n.files) {
      m = Math.max(m, f.mtime);
      c++;
    }
    for (const d of n.dirs) {
      finish(d);
      m = Math.max(m, d.mtime);
      c += d.fileCount;
    }
    n.mtime = m;
    n.fileCount = c;
  };
  finish(root);
  return root;
}

export function sortDirs(dirs: DirNode[], mode: SortMode): DirNode[] {
  return [...dirs].sort((a, b) =>
    mode === "mtime" ? b.mtime - a.mtime || collator.compare(a.name, b.name) : collator.compare(a.name, b.name),
  );
}

export function sortFiles(files: FileEntry[], mode: SortMode): FileEntry[] {
  return [...files].sort((a, b) =>
    mode === "mtime" ? b.mtime - a.mtime || collator.compare(a.name, b.name) : collator.compare(a.name, b.name),
  );
}

export function findDir(root: DirNode, path: string): DirNode | null {
  if (!path) return root;
  let node: DirNode | undefined = root;
  const parts = path.split("/");
  for (let i = 0; i < parts.length && node; i++) {
    const p = parts.slice(0, i + 1).join("/");
    node = node.dirs.find((d) => d.path === p);
  }
  return node ?? null;
}

/** The tree with only the files `keep` accepts; folders left without files are dropped. */
export function filterFiles(root: DirNode, keep: (f: FileEntry) => boolean): DirNode {
  const walk = (n: DirNode): DirNode | null => {
    const files = n.files.filter(keep);
    const dirs = n.dirs.map(walk).filter((d): d is DirNode => d !== null);
    if (n.path && !files.length && !dirs.length) return null;
    let mtime = 0;
    let fileCount = files.length;
    for (const f of files) mtime = Math.max(mtime, f.mtime);
    for (const d of dirs) {
      mtime = Math.max(mtime, d.mtime);
      fileCount += d.fileCount;
    }
    return { ...n, files, dirs, mtime, fileCount };
  };
  return walk(root) ?? root;
}


/** Every visible file and folder git ignores (the tree's marks), for lists not built from the tree. */
export function ignoredPaths(tree: TreeResponse): Set<string> {
  const out = new Set<string>(tree.ignored_dirs ?? []);
  for (const f of tree.files) if (f.ignored) out.add(f.path);
  return out;
}

/** The tree without `paths` (and everything below them): hides the user just asked for, shown at
 * once while the server applies them. */
export function withoutHidden(tree: TreeResponse, paths: ReadonlySet<string>): TreeResponse {
  if (!paths.size) return tree;
  const gone = (p: string): boolean => {
    for (let q = p; q; q = dirname(q)) if (paths.has(q)) return true;
    return false;
  };
  const files = tree.files.filter((f) => !gone(f.path));
  const dirs = tree.dirs.filter((d) => !d || !gone(d));
  const kept = tree.ignored_dirs?.filter((d) => !gone(d));
  return { ...tree, files, dirs, ...(kept ? { ignored_dirs: kept } : {}) };
}

/** The root's own folders, sorted (the search dialog's folder filter). */
export function topLevelDirs(dirs: readonly string[]): string[] {
  return dirs.filter((d) => d && !d.includes("/")).sort();
}

/** A git-ignored row: its title says so (the row is dimmed with IGNORED_CLASS). */
export function ignoredTitle(e: { path: string; ignored?: boolean }): { title?: string } {
  return e.ignored ? { title: `${e.path} · ${IGNORED_NOTE}` } : {};
}

/** How many files the home page lists under "Recently changed". */
export const RECENT_LIMIT = 15;

/** The most recently modified files, newest first. */
export function recentlyChanged(files: readonly FileEntry[], limit = RECENT_LIMIT): FileEntry[] {
  return [...files].sort((a, b) => b.mtime - a.mtime).slice(0, limit);
}

/** Total size in bytes. */
export function totalSize(files: readonly FileEntry[]): number {
  return files.reduce((n, f) => n + f.size, 0);
}
