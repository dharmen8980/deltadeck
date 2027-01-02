/** A search hit's line with the matched ranges in <mark>. Server ranges are code-point offsets (Python str indices). */
export function Highlighted({ text, ranges }: { text: string; ranges: [number, number][] }) {
  const chars = Array.from(text);
  const sorted = [...ranges].filter(([s, e]) => e > s).sort((a, b) => a[0] - b[0]);
  const out: React.ReactNode[] = [];
  let pos = 0;
  sorted.forEach(([s, e], i) => {
    const start = Math.max(s, pos);
    const end = Math.min(e, chars.length);
    if (start >= end) return;
    if (start > pos) out.push(chars.slice(pos, start).join(""));
    out.push(
      <mark key={i} className="hl">
        {chars.slice(start, end).join("")}
      </mark>,
    );
    pos = end;
  });
  if (pos < chars.length) out.push(chars.slice(pos).join(""));
  return <>{out}</>;
}
