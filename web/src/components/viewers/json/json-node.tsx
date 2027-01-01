"use client";

import { createContext, memo, useContext, useState } from "react";
import { ChevronRightIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type Json = null | boolean | number | string | Json[] | { [k: string]: Json };

/** Children of a node shown at first, and per "Show more". */
const PAGE = 100;
/** Expand all / Collapse all (the tree remounts with the new mode); "default": the first two levels. */
export const ExpandCtx = createContext<{ mode: "default" | "all" | "none" }>({ mode: "default" });

function Primitive({ value }: { value: Json }) {
  if (value === null) return <span className="text-muted-foreground italic">null</span>;
  if (typeof value === "boolean") return <span className="text-violet-600 dark:text-violet-400">{String(value)}</span>;
  if (typeof value === "number") return <span className="text-sky-700 dark:text-sky-400">{String(value)}</span>;
  return (
    <span className="break-all whitespace-pre-wrap text-emerald-700 dark:text-emerald-400">
      &quot;{value as string}&quot;
    </span>
  );
}

/** One value of the JSON tree: a primitive, or an object / array that opens and closes. */
export const JsonNode = memo(function JsonNode({
  name,
  value,
  depth,
  last,
}: {
  name: string | number | null;
  value: Json;
  depth: number;
  last: boolean;
}) {
  const { mode } = useContext(ExpandCtx);
  const isObj = value !== null && typeof value === "object";
  const [open, setOpen] = useState(mode === "all" ? true : mode === "none" ? depth === 0 : depth < 2);
  const [shown, setShown] = useState(PAGE);

  const label =
    name === null ? null : (
      <span className="text-rose-700 dark:text-rose-300">
        {typeof name === "number" ? name : `"${name}"`}
        <span className="text-muted-foreground">: </span>
      </span>
    );

  if (!isObj) {
    return (
      <div className="pl-5">
        {label}
        <Primitive value={value} />
        {last ? null : <span className="text-muted-foreground">,</span>}
      </div>
    );
  }

  const isArr = Array.isArray(value);
  const entries: [string | number, Json][] = isArr
    ? (value as Json[]).map((v, i) => [i, v])
    : Object.entries(value as Record<string, Json>);
  const [openB, closeB] = isArr ? ["[", "]"] : ["{", "}"];

  return (
    <div className={depth === 0 ? "" : "pl-5"}>
      <div className="-ml-5 flex items-start">
        <button
          type="button"
          className="mt-0.5 mr-1 flex size-4 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-muted"
          onClick={() => setOpen((o) => !o)}
          aria-label={open ? "Collapse" : "Expand"}
          disabled={entries.length === 0}
        >
          {entries.length ? <ChevronRightIcon className={cn("size-3.5 transition-transform", open && "rotate-90")} /> : null}
        </button>
        <span>
          {label}
          <span className="text-muted-foreground">{openB}</span>
          {!open || entries.length === 0 ? (
            <>
              {entries.length ? (
                <button
                  type="button"
                  className="mx-1 rounded bg-muted px-1 text-xs text-muted-foreground hover:text-foreground"
                  onClick={() => setOpen(true)}
                >
                  {entries.length} {isArr ? (entries.length === 1 ? "item" : "items") : entries.length === 1 ? "key" : "keys"}
                </button>
              ) : null}
              <span className="text-muted-foreground">
                {closeB}
                {last ? "" : ","}
              </span>
            </>
          ) : null}
        </span>
      </div>
      {open && entries.length ? (
        <>
          {entries.slice(0, shown).map(([k, v], i) => (
            <JsonNode key={k} name={isArr ? (k as number) : k} value={v} depth={depth + 1} last={i === entries.length - 1} />
          ))}
          {entries.length > shown ? (
            <div className="pl-5">
              <Button size="xs" variant="outline" className="my-1" onClick={() => setShown((s) => s + PAGE)}>
                Show {Math.min(PAGE, entries.length - shown)} more ({entries.length - shown} hidden)
              </Button>
            </div>
          ) : null}
          <div className="text-muted-foreground">
            {closeB}
            {last ? "" : ","}
          </div>
        </>
      ) : null}
    </div>
  );
});
