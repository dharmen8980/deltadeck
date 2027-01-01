// Tab-separated text for the clipboard (no "@/" imports: tested with plain node).

/** One field: quoted, its quotes doubled, when it holds a tab, a line break or a quote (as spreadsheets read it). */
export function tsvField(value: string): string {
  return /[\t\n\r"]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/** A header and rows as TSV, every row padded to `width` fields, lines ending in "\n". */
export function toTsv(header: string[], rows: string[][], width: number): string {
  const line = (r: string[]) => Array.from({ length: width }, (_, i) => tsvField(r[i] ?? "")).join("\t");
  return [header, ...rows].map(line).join("\n") + "\n";
}
