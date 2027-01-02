// The loaded parts of a large text (/api/text): segments by byte offset, merged as more of the
// file is loaded, and the gaps between them. No "@/" imports: unit tested with node --test.

import type { TextSegment } from "../api/types/viewers.ts";
import { MIB } from "../constants/units.ts";

/** The most the server returns for one range (1 MB). */
export const MAX_CHUNK = MIB;

export interface Seg extends TextSegment {
  lines: string[];
}

export interface Gap {
  start: number;
  end: number;
}

const enc = new TextEncoder();
const dec = new TextDecoder();

function toSeg(s: TextSegment): Seg {
  const body = s.text.endsWith("\n") ? s.text.slice(0, -1) : s.text;
  return { ...s, lines: s.text.length === 0 ? [] : body.split("\n") };
}

/** Merge segments by byte offset. Segment boundaries are always line boundaries. */
export function mergeSegments(existing: Seg[], incoming: TextSegment[]): Seg[] {
  const all = [...existing, ...incoming.map(toSeg)].sort((a, b) => a.start - b.start);
  const out: Seg[] = [];
  for (const cur of all) {
    const last = out[out.length - 1];
    if (!last || cur.start > last.end) {
      out.push(cur);
      continue;
    }
    if (cur.end <= last.end) continue; // fully contained
    const tailBytes = enc.encode(cur.text).subarray(last.end - cur.start);
    out[out.length - 1] = toSeg({
      start: last.start,
      end: cur.end,
      start_line: last.start_line,
      text: last.text + dec.decode(tailBytes),
    });
  }
  return out;
}

export function computeGaps(segs: Seg[], size: number): Gap[] {
  const gaps: Gap[] = [];
  let pos = 0;
  for (const s of segs) {
    if (s.start > pos) gaps.push({ start: pos, end: s.start });
    pos = Math.max(pos, s.end);
  }
  if (pos < size) gaps.push({ start: pos, end: size });
  return gaps;
}
