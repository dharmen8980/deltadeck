/** How long a downloaded blob's URL stays valid: the browser reads it after the click returns. */
export const BLOB_URL_REVOKE_MS = 10_000;

/** Saves `blob` as a download named `name` (a temporary link, clicked). */
export function saveBlob(blob: Blob, name: string, revokeAfterMs = BLOB_URL_REVOKE_MS): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), revokeAfterMs);
}
