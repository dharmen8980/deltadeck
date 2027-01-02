// The diagrams of a page, for the full-screen preview's previous/next: each rendered diagram
// registers itself (components/viewers/diagrams/mermaid-diagram.tsx). One registry per page.
// No "@/" imports.

import { createEmitter } from "../store/create-store.ts";

export interface PreviewItem {
  id: string;
  /** element in the page (document order and scope) */
  el: HTMLElement;
  svg: string;
  /** the mermaid source `svg` was rendered from */
  source: string;
  width: number;
  height: number;
  title: string;
  dark: boolean;
}

const previews = new Map<string, PreviewItem>();
const previewsChanged = createEmitter();
let previewVersion = 0;

function bumpPreviews() {
  previewVersion++;
  previewsChanged.emit();
}

export function registerPreview(item: PreviewItem): () => void {
  previews.set(item.id, item);
  bumpPreviews();
  return () => {
    if (previews.get(item.id) !== item) return;
    previews.delete(item.id);
    bumpPreviews();
  };
}

export const subscribePreviews = previewsChanged.subscribe;

export const getPreviewVersion = () => previewVersion;

/** Registered previews in the same view as `id`, in document order. */
export function previewSiblings(id: string): PreviewItem[] {
  const start = previews.get(id);
  if (!start) return [];
  const scope = start.el.closest(".print-area") ?? document.body;
  return Array.from(previews.values())
    .filter((p) => p.el.isConnected && scope.contains(p.el))
    .sort((a, b) => (a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
}
