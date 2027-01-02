"use client";

import { useEffect, useState } from "react";
import { DownloadIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { errorMessage, rawUrl } from "@/lib/api";
import { loadXlsx, peekXlsx } from "@/lib/files/file-cache";
import { useAsync } from "@/hooks/use-async";
import { ViewerError, ViewerLoading, type ViewerProps } from "../common";
import { DataTable } from "./data-table";
import { usePageFollowUp, usePageOffset } from "@/hooks/viewers/use-table-page";
import { tablePage } from "@/lib/layout/table-pager";
import { TablePager } from "./table-pager";

export function XlsxViewer({ file, reloadKey }: ViewerProps) {
  // the sheet shown (index; back to the first for another file); a new sheet starts at its first page
  const [picked, setPicked] = useState({ path: file.path, sheet: 0 });
  const sheet = picked.path === file.path ? picked.sheet : 0;
  const { offset, target, nonce, go } = usePageOffset(`${file.path}\n${sheet}`);
  const { data, error, loading } = useAsync(
    file.path,
    reloadKey,
    (signal) => loadXlsx(file, sheet, offset, signal),
    `${sheet}:${offset}:${nonce}`,
    () => peekXlsx(file, sheet, offset),
  );
  const page = data && data.sheet === sheet ? tablePage(data) : null;
  usePageFollowUp(page, loading, offset, target, go);
  // the workbook lost sheets on disk: show the last one there is (not after a failed
  // request, whose stale data still holds the sheet shown before)
  const clamped = data && !loading && !error && data.sheet < sheet ? data.sheet : null;
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (clamped !== null) setPicked({ path: file.path, sheet: clamped });
  }, [clamped, file.path]);
  if (!data) {
    if (error) return <ViewerError message={errorMessage(error)} file={file} />;
    return loading ? <ViewerLoading /> : null;
  }
  const download = (
    <Button asChild size="sm" variant="outline">
      <a href={rawUrl(file.path)} download={file.name}>
        <DownloadIcon /> Download .xlsx
      </a>
    </Button>
  );
  if (!data.sheets.length) {
    return (
      <div className="space-y-3 p-6 text-sm text-muted-foreground">
        <p>This workbook has no sheets.</p>
        {download}
      </div>
    );
  }
  const paged = page ? page.offset > 0 || page.hasMore : false;
  return (
    <Tabs
      value={String(sheet)}
      onValueChange={(v) => setPicked({ path: file.path, sheet: Number(v) })}
      className="space-y-3 p-4 md:p-6"
    >
      <div className="flex flex-wrap items-center gap-2">
        <TabsList>
          {data.sheets.map((s, i) => (
            <TabsTrigger key={i} value={String(i)}>
              {s.name}
            </TabsTrigger>
          ))}
        </TabsList>
        <div className="ml-auto">{download}</div>
      </div>
      {!page ? (
        error && !loading ? (
          <p className="text-sm text-destructive">{errorMessage(error)}</p>
        ) : (
          <ViewerLoading />
        )
      ) : (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span>{data.total_rows.toLocaleString()} rows</span>
            {paged ? (
              <Badge variant="secondary">
                {page.count ? `rows ${(page.offset + 1).toLocaleString()}–${(page.offset + page.count).toLocaleString()}` : "no rows"}
              </Badge>
            ) : null}
            {data.cols_truncated ? <Badge variant="secondary">first {data.header.length} columns</Badge> : null}
            {paged ? <span className="text-xs">Sorting and find cover this page.</span> : null}
          </div>
          {data.header.length || data.rows.length ? (
            <>
              <DataTable header={data.header} rows={data.rows} rowOffset={data.offset} highlightRow={target} scrollKey={nonce} />
              <TablePager page={page} loading={loading} error={error} go={go} />
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Empty sheet.</p>
          )}
        </div>
      )}
    </Tabs>
  );
}
