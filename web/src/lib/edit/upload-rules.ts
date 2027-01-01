// Which files an upload refuses before sending them: the server's allowed extensions and size limit.

import type { AppConfig } from "@/lib/api";
import { MIB } from "@/lib/constants/units";

export function uploadProblem(file: File, config: AppConfig | null): string | null {
  const exts = config?.upload_ext;
  const max = config?.upload_max_bytes;
  const name = file.name;
  const i = name.lastIndexOf(".");
  const ext = i > 0 ? name.slice(i + 1).toLowerCase() : "";
  if (exts && exts.length && !exts.map((e) => e.toLowerCase().replace(/^\./, "")).includes(ext)) {
    return `${name}: .${ext || "(none)"} files are not allowed (allowed: ${exts.join(", ")})`;
  }
  if (typeof max === "number" && max > 0 && file.size > max) {
    return `${name}: larger than the ${Math.round(max / MIB)} MB upload limit`;
  }
  return null;
}
