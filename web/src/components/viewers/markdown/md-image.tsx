"use client";

import { useState } from "react";
import { ImageOffIcon, ShieldOffIcon } from "lucide-react";
import { rawUrl } from "@/lib/api";
import { markdownImage } from "@/lib/markdown/pipeline";

/** A markdown image: files in the root load (eagerly in print); external ones are never loaded. */
export function MdImage({
  src,
  alt,
  title,
  docPath,
  print = false,
}: {
  src: string;
  alt: string;
  title?: string;
  docPath: string;
  print?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  if (!src) return null;
  const image = markdownImage(docPath, src);
  if (image.kind === "external") {
    return (
      <span
        className="md-image-blocked not-prose inline-flex max-w-full items-center gap-1.5 rounded border border-dashed px-2 py-1 align-middle text-xs text-muted-foreground"
        title="External images are never loaded by this viewer"
      >
        <ShieldOffIcon className="size-3.5 shrink-0" />
        <span className="truncate">external image blocked: {src}</span>
      </span>
    );
  }
  if (image.kind === "missing" || failed) {
    return (
      <span className="md-image-missing not-prose inline-flex items-center gap-1.5 rounded border border-dashed px-2 py-1 text-xs text-muted-foreground">
        <ImageOffIcon className="size-3.5" /> image not available: {src}
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={rawUrl(image.path)}
      alt={alt}
      title={title}
      loading={print ? "eager" : "lazy"}
      decoding={print ? "sync" : undefined}
      onError={() => setFailed(true)}
      className="md-image mx-auto max-w-full rounded"
    />
  );
}
