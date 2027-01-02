"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronsDownUpIcon, ChevronsUpDownIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useRoute } from "@/hooks/use-route";
import { errorMessage, hasStatus, HTTP } from "@/lib/api";
import { loadContent, peekContent } from "@/lib/files/file-cache";
import { parseLineHash } from "@/lib/highlight/code-lines";
import { HIGHLIGHT_MAX_BYTES } from "@/lib/highlight/constants";
import { useFileChange } from "@/hooks/changes/use-file-changes";
import { useLineMarks } from "@/hooks/changes/use-line-marks";
import { useFindId, useFindSource } from "@/components/find/use-find-source";
import { useAsync } from "@/hooks/use-async";
import { ViewerError, ViewerLoading, type ViewerProps } from "../common";
import { CodeLines } from "../code/code-lines";
import { TextViewer } from "../text/text-viewer";
import { ExpandCtx, JsonNode, type Json } from "./json-node";

export function JsonViewer({ file, reloadKey }: ViewerProps) {
  const { hash } = useRoute();
  const lineTarget = parseLineHash(hash) !== null;
  const { data, error, loading } = useAsync(
    file.path,
    reloadKey,
    (signal) => loadContent(file, signal),
    "",
    () => peekContent(file),
  );
  const [tab, setTab] = useState<string | null>(null);
  const [expand, setExpand] = useState<{ mode: "default" | "all" | "none"; gen: number }>({ mode: "default", gen: 0 });
  const [pretty, setPretty] = useState<boolean | null>(null);
  // Find in the tree: its rendered text (the Source tab searches the whole text). With nodes
  // collapsed, the note says how many matches the source text has beyond the ones shown.
  const treeRef = useRef<HTMLDivElement>(null);
  const findId = useFindId();
  const findText = useRef({ text: "", version: 0 });
  useFindSource(
    () => ({
      kind: "dom",
      root: () => treeRef.current,
      note: async (q, total) => {
        if (!treeRef.current?.querySelector('button[aria-label="Expand"]')) return undefined;
        const { runFind } = await import("@/lib/find/run");
        const t = findText.current;
        const r = await runFind(`json:${findId}:${t.version}`, t.text, q.query, q.options);
        const n = r.starts.length;
        if (r.error || n <= total) return undefined;
        return `${n.toLocaleString()}${r.capped ? "+" : ""} in the source; collapsed nodes are not searched: Expand all, or use Source`;
      },
    }),
    [findId],
  );

  const parsed = useMemo(() => {
    if (!data) return null;
    try {
      return { ok: true as const, value: JSON.parse(data.text) as Json };
    } catch (e) {
      return { ok: false as const, error: errorMessage(e) };
    }
  }, [data]);

  const original = data?.text ?? "";
  useEffect(() => {
    if (findText.current.text !== original) findText.current = { text: original, version: findText.current.version + 1 };
  }, [original]);
  const multiLine = original.trimEnd().includes("\n");
  const usePretty = pretty ?? (!multiLine && !lineTarget);
  const source = useMemo(() => {
    if (!parsed?.ok || !usePretty) return original;
    return JSON.stringify(parsed.value, null, 2);
  }, [parsed, usePretty, original]);

  // Changes since the last view, on the source: the banner's diff for the original text; the
  // pretty-printed view compares both versions pretty-printed (an earlier copy that does not
  // parse gets no marks there).
  const fc = useFileChange();
  const changedBase = fc?.changed ? (fc.baseText ?? null) : null;
  const prettyBase = useMemo<string | null | undefined>(() => {
    if (!parsed?.ok || !usePretty) return undefined;
    if (changedBase === null) return null;
    try {
      return JSON.stringify(JSON.parse(changedBase), null, 2);
    } catch {
      return null;
    }
  }, [parsed, usePretty, changedBase]);
  const marks = useLineMarks(source, {
    base: prettyBase,
    words: source.length <= HIGHLIGHT_MAX_BYTES,
    skip: !parsed?.ok,
  });

  // A changed file opens on the source, where the changes are marked (the tree has no marks). Decided
  // once per open: neither Mark as seen nor a live change while reading switches the tab.
  const [first, setFirst] = useState<{ path: string; text: string; source: boolean } | null>(null);
  if (data && (!first || first.path !== file.path)) setFirst({ path: file.path, text: data.text, source: false });
  else if (first && !first.source && tab === null && data?.text === first.text && fc?.changed) setFirst({ ...first, source: true });
  const autoSource = Boolean(first && first.path === file.path && first.source);

  if (hasStatus(error, HTTP.TOO_LARGE)) return <TextViewer file={file} reloadKey={reloadKey} />;
  if (!data) {
    if (error) return <ViewerError message={errorMessage(error)} file={file} />;
    return loading ? <ViewerLoading /> : null;
  }
  if (parsed && !parsed.ok) {
    return (
      <div>
        <div className="no-print border-b bg-amber-500/10 px-4 py-1.5 text-xs text-amber-800 dark:text-amber-300">
          Not valid JSON ({parsed.error}); showing as text.
        </div>
        <TextViewer file={file} reloadKey={reloadKey} />
      </div>
    );
  }

  const activeTab = tab ?? (lineTarget || autoSource ? "source" : "tree");

  return (
    <Tabs value={activeTab} onValueChange={setTab} className="gap-0">
      <div className="no-print sticky top-[var(--header-h,3.5rem)] z-10 flex flex-wrap items-center gap-2 border-b bg-background/95 px-4 py-1.5 backdrop-blur">
        <TabsList>
          <TabsTrigger value="tree">Tree</TabsTrigger>
          <TabsTrigger value="source">Source</TabsTrigger>
        </TabsList>
        {activeTab === "tree" ? (
          <div className="ml-auto flex gap-1">
            <Button size="sm" variant="ghost" onClick={() => setExpand((e) => ({ mode: "all", gen: e.gen + 1 }))}>
              <ChevronsUpDownIcon /> Expand all
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setExpand((e) => ({ mode: "none", gen: e.gen + 1 }))}>
              <ChevronsDownUpIcon /> Collapse all
            </Button>
          </div>
        ) : parsed?.ok ? (
          <div className="ml-auto flex gap-1">
            <Button size="sm" variant={usePretty ? "ghost" : "secondary"} onClick={() => setPretty(false)}>
              Original
            </Button>
            <Button size="sm" variant={usePretty ? "secondary" : "ghost"} onClick={() => setPretty(true)}>
              Pretty-printed
            </Button>
          </div>
        ) : null}
      </div>
      <TabsContent value="tree" className="overflow-x-auto px-6 py-4 font-mono text-[13px] leading-relaxed">
        {parsed?.ok ? (
          <ExpandCtx.Provider value={{ mode: expand.mode }}>
            <div ref={treeRef} className="pl-5">
              <JsonNode key={expand.gen} name={null} value={parsed.value} depth={0} last />
            </div>
          </ExpandCtx.Provider>
        ) : null}
      </TabsContent>
      <TabsContent value="source">
        <CodeLines code={source} lang={source.length <= HIGHLIGHT_MAX_BYTES ? "json" : null} marks={marks} />
      </TabsContent>
    </Tabs>
  );
}
