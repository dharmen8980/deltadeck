"use client";

import { Badge } from "@/components/ui/badge";
import { errorMessage } from "@/lib/api";
import { loadCsv, peekCsv } from "@/lib/files/file-cache";
import { useAsync } from "@/hooks/use-async";
import { ViewerError, ViewerLoading, type ViewerProps } from "../common";
import { DataTable } from "./data-table";
import { usePageFollowUp, usePageOffset } from "@/hooks/viewers/use-table-page";
import { tablePage } from "@/lib/layout/table-pager";
import { TablePager } from "./table-pager";

export function CsvViewer({ file, reloadKey }: ViewerProps) {
  const { offset, target, nonce, go } = usePageOffset(file.path);
  const { data, error, loading } = useAsync(
    file.path,
    reloadKey,
    (signal) => loadCsv(file, offset, signal),
    `${offset}:${nonce}`,
    () => peekCsv(file, offset),
  );
  const page = data ? tablePage(data) : null;
  usePageFollowUp(page, loading, offset, target, go);
  if (!data || !page) {
    if (error) return <ViewerError message={errorMessage(error)} file={file} />;
    return loading ? <ViewerLoading /> : null;
  }
  const paged = page.offset > 0 || page.hasMore;
  return (
    <div className="space-y-3 p-4 md:p-6">
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <span>
          {data.total_estimated ? "about " : ""}
          {data.total_rows.toLocaleString()} rows, {Math.max(data.total_cols, data.header.length).toLocaleString()} columns
        </span>
        {paged ? (
          <Badge variant="secondary">
            {page.count ? `rows ${(page.offset + 1).toLocaleString()}–${(page.offset + page.count).toLocaleString()}` : "no rows"}
          </Badge>
        ) : null}
        {data.cols_truncated ? <Badge variant="secondary">first {data.header.length} columns</Badge> : null}
        <span className="text-xs">Click a column header to sort{paged ? "; sorting and find cover this page" : ""}.</span>
      </div>
      <DataTable header={data.header} rows={data.rows} rowOffset={data.offset} highlightRow={target} scrollKey={nonce} />
      <TablePager page={page} loading={loading} error={error} go={go} />
    </div>
  );
}
