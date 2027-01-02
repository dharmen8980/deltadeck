"use client";

import { useCallback, useState, type RefObject } from "react";
import { toast } from "sonner";
import { errorMessage, hasStatus, HTTP } from "@/lib/api";
import { editApi } from "@/lib/edit/edit-api";
import { imageAssetsDir, imageLinks, imageStamp, pastedImageName } from "@/lib/edit/pasted-images";
import type { CodeEditorHandle } from "@/lib/editor/handle";
import { dirname } from "@/lib/files/paths";
import { pluralSuffix } from "@/lib/files/format";

/**
 * Images pasted or dropped into a markdown document: uploaded next to it (assets/) and linked as
 * their own paragraph. Other files, or any file outside markdown, only get a hint.
 */
export function useEditorImageDrop(isMd: boolean, pathRef: RefObject<string>, editorRef: RefObject<CodeEditorHandle | null>) {
  const [uploading, setUploading] = useState(false);

  const onFiles = useCallback(
    (files: File[], pos: number | null): boolean => {
      if (!isMd) {
        toast.info("Drop files on a folder in the tree to upload them.");
        return true;
      }
      const images = files.filter((f) => f.type.startsWith("image/"));
      if (!images.length) {
        toast.info("Only images can be pasted or dropped into the editor.", {
          description: "Drop other files on a folder in the tree to upload them.",
        });
        return true;
      }
      const docDir = dirname(pathRef.current);
      const assets = imageAssetsDir(docDir);
      const when = imageStamp();
      const named = images.map((f, i) => new File([f], pastedImageName(f, when, i, images.length), { type: f.type }));
      setUploading(true);
      (async () => {
        try {
          try {
            await editApi.mkdir(assets);
          } catch (e) {
            if (!hasStatus(e, HTTP.CONFLICT)) throw e;
          }
          const r = await editApi.upload(assets, named);
          const links = imageLinks(r.paths ?? [], docDir);
          if (links.length) editorRef.current?.insertAt(pos, links.join("\n"), true);
          toast.success(`Uploaded ${links.length} image${pluralSuffix(links.length)}`, {
            description: (r.paths ?? []).join(", "),
          });
        } catch (e) {
          toast.error("Image upload failed", { description: errorMessage(e) });
        } finally {
          setUploading(false);
        }
      })();
      return true;
    },
    [isMd, pathRef, editorRef],
  );

  return { uploading, onFiles };
}
