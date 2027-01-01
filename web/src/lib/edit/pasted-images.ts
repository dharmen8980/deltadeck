// Images pasted or dropped into the markdown editor: uploaded to an `assets`
// folder next to the document as `image-YYYYMMDD-HHMMSS.<ext>`, then linked.

const IMAGE_EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/gif": "gif",
  "image/webp": "webp",
  "image/svg+xml": "svg",
};

/** The folder pasted images go to: `assets` beside the document. */
export function imageAssetsDir(docDir: string): string {
  return docDir ? `${docDir}/assets` : "assets";
}

/** "YYYYMMDD-HHMMSS" in local time. */
export function imageStamp(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

/** Upload name of image `index` of `count` pasted together: `image-<when>[-n].<ext>`. */
export function pastedImageName(file: { type: string; name: string }, when: string, index: number, count: number): string {
  const ext = IMAGE_EXT[file.type] ?? (file.name.includes(".") ? file.name.split(".").pop()!.toLowerCase() : "png");
  return `image-${when}${count > 1 ? `-${index + 1}` : ""}.${ext}`;
}

/** `![](…)` links to the uploaded paths, relative to the document's folder. */
export function imageLinks(paths: string[], docDir: string): string[] {
  const prefix = docDir ? `${docDir}/` : "";
  return paths.map((p) => {
    const rel = p.startsWith(prefix) ? p.slice(prefix.length) : p;
    const target = /[\s()<>]/.test(rel) ? `<${rel}>` : rel;
    return `![](${target})`;
  });
}
