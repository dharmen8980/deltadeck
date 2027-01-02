"use client";

import { errorMessage, hasStatus, HTTP } from "@/lib/api";
import { loadContent, peekContent } from "@/lib/files/file-cache";
import { langForFile } from "@/lib/highlight";
import { useLineMarks } from "@/components/changes/use-line-marks";
import { HIGHLIGHT_MAX_BYTES } from "@/lib/highlight/code-lines";
import { useAsync } from "@/hooks/use-async";
import { ViewerError, ViewerLoading, type ViewerProps } from "../common";
import { TextViewer } from "../text/text-viewer";
import { CodeLines } from "./code-lines";
import { CodeWithOutline } from "./code-outline";

export function CodeViewer({ file, reloadKey }: ViewerProps) {
  const tooBig = file.size > HIGHLIGHT_MAX_BYTES;
  const { data, error, loading } = useAsync(
    tooBig ? "" : file.path,
    reloadKey,
    (signal) => (tooBig ? Promise.resolve(null) : loadContent(file, signal)),
    "",
    () => (tooBig ? undefined : peekContent(file)),
  );
  const large = tooBig || hasStatus(error, HTTP.TOO_LARGE);
  // Changes since the last view: on the code, and as dots in the outline.
  const marks = useLineMarks(large ? undefined : (data?.text ?? ""), { words: !large });
  if (large)
    return (
      <CodeWithOutline file={file} text={null} changes={marks}>
        <TextViewer file={file} reloadKey={reloadKey} marks={marks} />
      </CodeWithOutline>
    );
  if (data)
    return (
      <CodeWithOutline file={file} text={data.text} changes={marks}>
        <CodeLines code={data.text} lang={langForFile(file.name, file.ext)} marks={marks} />
      </CodeWithOutline>
    );
  if (error) return <ViewerError message={errorMessage(error)} file={file} />;
  return loading ? <ViewerLoading /> : null;
}
