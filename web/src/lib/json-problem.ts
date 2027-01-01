// Where a JSON document is invalid, for the editor's live indicator and save dialog.

export interface JsonProblem {
  message: string;
  line: number;
  col: number;
}

export function jsonProblem(text: string): JsonProblem | null {
  if (!text.trim()) return { message: "The document is empty.", line: 1, col: 1 };
  try {
    JSON.parse(text);
    return null;
  } catch (e) {
    const message = (e as Error).message || "Invalid JSON";
    const lc = /line (\d+) column (\d+)/i.exec(message);
    if (lc) return { message, line: Number(lc[1]), col: Number(lc[2]) };
    const pos = /position (\d+)/i.exec(message);
    if (pos) {
      const p = Math.min(Number(pos[1]), text.length);
      const before = text.slice(0, p);
      const line = before.split("\n").length;
      const col = p - before.lastIndexOf("\n");
      return { message, line, col };
    }
    return { message, line: text.split("\n").length, col: 1 };
  }
}
