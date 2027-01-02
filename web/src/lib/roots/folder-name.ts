// No "@/" imports: unit tested with node --test.

/** The last segment of an absolute folder path (POSIX or Windows separators, trailing ones ignored);
 * the path itself when it has none (e.g. "/"). Not files/paths.ts basename: that one takes
 * root-relative POSIX paths. */
export function folderName(p: string): string {
  return p.replace(/[/\\]+$/, "").split(/[/\\]/).pop() || p;
}
