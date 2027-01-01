"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { CheckIcon, CopyIcon } from "lucide-react";
import { HIGHLIGHT_MAX_BYTES } from "@/lib/highlight/code-lines";
import { useCodeTheme, useColorScheme } from "@/lib/highlight/code-theme-pref";
import { cachedHighlight, highlight, langForFence } from "@/lib/highlight";
import { useCopied } from "@/hooks/use-copied";

/** A fence longer than this gets the "long code" style (smaller in print). */
const LONG_CODE_LINES = 40;
/** The widest `--code-cols` a block reports (the PDF layout shrinks the font to fit it). */
const CODE_COLS_MAX = 400;
/** Columns a tab counts for in that width. */
const TAB_AS_SPACES = "    ";

/** A fenced code block: highlighted (from the cache at once when done before), with a copy button. */
export function CodeBlock({ code, lang }: { code: string; lang: string }) {
  const shikiLang = langForFence(lang);
  const [html, setHtml] = useState<{ code: string; html: string } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const { copied, copy } = useCopied();
  const codeTheme = useCodeTheme();
  const scheme = useColorScheme();
  const highlightable = Boolean(shikiLang) && code.length <= HIGHLIGHT_MAX_BYTES;
  // Highlighted before (Back, another block with the same code): shown at once.
  const cached = shikiLang && highlightable ? cachedHighlight(code, shikiLang, codeTheme, scheme) : undefined;
  const shown = cached ?? (html?.code === code ? html.html : undefined);
  // The PDF print page waits until no element is marked pending.
  const pending = highlightable && shown === undefined && failed !== code;
  const lines = code.split("\n");
  const long = lines.length > LONG_CODE_LINES;
  // Longest line (tabs as 4): the PDF layout shrinks the font so wide code fits instead of wrapping.
  const cols = Math.max(1, ...lines.map((l) => l.replace(/\t/g, TAB_AS_SPACES).length));

  useEffect(() => {
    if (!shikiLang || code.length > HIGHLIGHT_MAX_BYTES) return;
    let cancelled = false;
    highlight(code, shikiLang, codeTheme, scheme)
      .then((h) => !cancelled && setHtml({ code, html: h }))
      .catch(() => !cancelled && setFailed(code));
    return () => {
      cancelled = true;
    };
  }, [code, shikiLang, codeTheme, scheme]);

  return (
    <div
      className={`code-block not-prose group relative my-4 overflow-hidden rounded-lg border bg-code${long ? " code-long" : ""}`}
      data-pdf-pending={pending ? "code" : undefined}
      style={{ "--code-cols": Math.min(cols, CODE_COLS_MAX) } as CSSProperties}
    >
      {lang ? (
        <div className="absolute left-3 top-1 select-none text-[10px] uppercase tracking-wide text-muted-foreground/70">
          {lang}
        </div>
      ) : null}
      <button
        type="button"
        onClick={() => copy(code)}
        className="no-print absolute right-2 top-1.5 rounded p-1 text-muted-foreground opacity-0 transition-opacity hover:bg-muted hover:text-foreground group-hover:opacity-100"
        aria-label="Copy code"
      >
        {copied ? <CheckIcon className="size-3.5" /> : <CopyIcon className="size-3.5" />}
      </button>
      {shown !== undefined ? (
        <div className={lang ? "pt-3" : ""} dangerouslySetInnerHTML={{ __html: shown }} />
      ) : (
        <pre className={`shiki ${lang ? "pt-3!" : ""}`}>
          <code>{code}</code>
        </pre>
      )}
    </div>
  );
}
