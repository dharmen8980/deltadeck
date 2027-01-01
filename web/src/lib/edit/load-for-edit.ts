// Loading a file for editing: its exact bytes, their sha256 (the save's base) and the text.

import { api, ApiError, rawUrl } from "@/lib/api";
import { FETCH_INIT, fetchOrThrow } from "@/lib/api/http";
import { API_MESSAGES } from "@/lib/api/messages";
import { HTTP } from "@/lib/constants/http-status";
import { sha256Hex } from "@/lib/util/digest";
import { EDIT_MAX_BYTES } from "@/lib/edit/constants";
import { sizeLimitLabel } from "@/lib/edit/edit-api";

export interface EditableText {
  text: string;
  sha256: string;
  size: number;
  /** every line break in the file is CRLF */
  crlf: boolean;
}

/** Fetch the exact bytes of a file, hash them and decode as UTF-8 (fails on invalid UTF-8).
 * reveal: a protected .env file, which /api/raw never serves: its text comes from /api/content with
 * reveal, checked against the sha256 of the bytes on disk (so invalid UTF-8 is refused there too). */
export async function loadEditable(
  path: string,
  signal?: AbortSignal,
  maxBytes = EDIT_MAX_BYTES,
  reveal = false,
): Promise<EditableText> {
  if (reveal) return loadRevealed(path, signal, maxBytes);
  const res = await fetchOrThrow(() => fetch(rawUrl(path), { ...FETCH_INIT, signal }));
  if (!res.ok) {
    throw new ApiError(res.status, res.status === HTTP.NOT_FOUND ? API_MESSAGES.notFoundShort : `${res.status} ${res.statusText}`, null);
  }
  const buf = await res.arrayBuffer();
  if (buf.byteLength > maxBytes) throw new Error(`This file is larger than ${sizeLimitLabel(maxBytes)} and cannot be edited here.`);
  const sha256 = await sha256Hex(buf);
  let text: string;
  try {
    // ignoreBOM keeps a leading BOM in the string so saving writes it back.
    text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(buf);
  } catch {
    throw new Error("This file is not valid UTF-8 text, so it cannot be edited here.");
  }
  return { text, sha256, size: buf.byteLength, crlf: allCrlf(text) };
}

function allCrlf(text: string): boolean {
  const lf = (text.match(/\n/g) ?? []).length;
  return lf > 0 && (text.match(/\r\n/g) ?? []).length === lf;
}

async function loadRevealed(path: string, signal: AbortSignal | undefined, maxBytes: number): Promise<EditableText> {
  const r = await api.revealedContent(path, signal);
  if (r.size > maxBytes) throw new Error(`This file is larger than ${sizeLimitLabel(maxBytes)} and cannot be edited here.`);
  const bytes = new TextEncoder().encode(r.text);
  // the server replaces invalid UTF-8: then the text no longer hashes to the file's bytes
  if (bytes.byteLength !== r.size || (await sha256Hex(bytes)) !== r.sha256) {
    throw new Error("This file is not valid UTF-8 text, so it cannot be edited here.");
  }
  return { text: r.text, sha256: r.sha256, size: r.size, crlf: allCrlf(r.text) };
}
