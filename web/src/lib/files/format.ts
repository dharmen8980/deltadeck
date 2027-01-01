// Display formatting shared by the viewer: sizes, times and counts.
// No `@/` imports: unit tested with node --test.

import {
  EPOCH_MS_THRESHOLD,
  MS_PER_SECOND,
  SECONDS_PER_DAY,
  SECONDS_PER_HOUR,
  SECONDS_PER_MINUTE,
  SECONDS_PER_MONTH,
} from "../constants/time.ts";
import { KIB } from "../constants/units.ts";

/** The plural ending of a count: "" for 1, else `many` ("file" + pluralSuffix(n), "match" + pluralSuffix(n, "es")). */
export const pluralSuffix = (n: number, many = "s") => (n === 1 ? "" : many);

/** "3 lines", "1 line", "1,200 lines" */
export const plural = (n: number, word: string) => `${n.toLocaleString()} ${word}${pluralSuffix(n)}`;

/** sizes below 10 (of their unit) keep one decimal: "2.5 MB", "12 MB" */
const ONE_DECIMAL_BELOW = 10;

export function formatBytes(n: number): string {
  if (!Number.isFinite(n)) return "?";
  if (n < KIB) return `${n} B`;
  const units = ["KB", "MB", "GB"];
  let v = n / KIB;
  let i = 0;
  while (v >= KIB && i < units.length - 1) {
    v /= KIB;
    i++;
  }
  return `${v < ONE_DECIMAL_BELOW ? v.toFixed(1) : Math.round(v)} ${units[i]}`;
}

export function formatTime(mtime: number): string {
  const d = new Date(mtime * MS_PER_SECOND);
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatRelative(mtime: number): string {
  const diff = Date.now() / MS_PER_SECOND - mtime;
  if (diff < SECONDS_PER_MINUTE) return "just now";
  if (diff < SECONDS_PER_HOUR) return `${Math.floor(diff / SECONDS_PER_MINUTE)}m ago`;
  if (diff < SECONDS_PER_DAY) return `${Math.floor(diff / SECONDS_PER_HOUR)}h ago`;
  if (diff < SECONDS_PER_MONTH) return `${Math.floor(diff / SECONDS_PER_DAY)}d ago`;
  return new Date(mtime * MS_PER_SECOND).toLocaleDateString();
}

/** Epoch milliseconds from seconds, milliseconds or an ISO string (NaN if unknown). */
export function whenMs(v: number | string | undefined | null): number {
  if (v === undefined || v === null || v === "") return NaN;
  if (typeof v === "number") return v > EPOCH_MS_THRESHOLD ? v : v * MS_PER_SECOND;
  const n = Number(v);
  return Number.isFinite(n) ? (n > EPOCH_MS_THRESHOLD ? n : n * MS_PER_SECOND) : Date.parse(v);
}

export function formatWhen(v: number | string | undefined | null): string {
  if (v === undefined || v === null || v === "") return "";
  const ms = whenMs(v);
  if (!Number.isFinite(ms)) return String(v);
  return new Date(ms).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}
