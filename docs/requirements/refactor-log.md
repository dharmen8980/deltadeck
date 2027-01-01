# Refactor log: removed and merged code

One row per deleted function or file, merged duplicate, or shim, per phase of the structure
refactor. Each row answers the four questions: is it really needed, what depends on it, what
will it break, can it be shorter. Each phase keeps its rows under its own heading, in the same
columns; phase F reviews them all.

## W1

| Phase | What (old path:symbol) | Action (removed / merged into / shim) | Why (which of the 4 questions) | Dependents updated | FR/NFR checked |
|---|---|---|---|---|---|
| W1 | web/src/lib/api.ts:ApiError, getJson's try/catch + body read | merged into lib/api/http.ts (ApiError, fetchOrThrow, readJsonBody); api.ts re-exports ApiError | Shorter: 4 clients repeated the same catch/abort/body code. getJson keeps its own 403/404 rewrite and the "Is `uv run deltadeck` running?" hint (API_MESSAGES.unreachableHint) | api.ts (51 importers unchanged via re-export) | FR-UI-*, FR-API (client), NFR-PERF-OPEN-* |
| W1 | web/src/lib/api.ts:qs, edit-api.ts:qs, hiding-api.ts count query, seen-store.ts:q | merged into lib/api/query.ts (qs, qsAlways, qsRepeat) | Shorter; the variants stay distinct (Q5): qs gives "" when empty, qsAlways keeps "?", qsRepeat uses encodeURIComponent; hiding's `root=` keeps its encodeURIComponent form | api.ts, edit-api.ts, hiding-api.ts, seen-store.ts | FR-HIDDEN-06, FR-CHANGES-01, FR-EDITOR-* |
| W1 | web/src/lib/edit-api.ts:detailMessage, roots-api.ts:detailMessage | merged into lib/api/http.ts:detailMessage / responseError | Exact duplicates | edit-api.ts, roots-api.ts | FR-EDITOR-*, FR-UI (roots) |
| W1 | edit-api.ts, roots-api.ts, seen-store.ts: 403 re-read-token-and-retry blocks | merged into lib/api/token-retry.ts:withTokenRetry | Three copies of one rule; per-client conditions kept (roots/seen: writes only; edit: any method) | the three clients | FR-EDITOR-*, FR-CHANGES-01 |
| W1 | hiding-api.ts:hidingClientId expression, seen-store.ts:newClientId | merged into lib/util/client-id.ts:newClientId | Duplicate; only the non-secure-context fallback format of the hiding id changes ("tab-…" to "<time>-<rand>"), which nothing parses (opaque ≤64 chars) | hiding-api.ts, seen-store.ts | FR-HIDDEN-06 |
| W1 | hand-rolled listener sets: prefs.ts:createPref, hiding-api.ts (state, hidden-changed, optimistic), git-ignored.ts, layout-prefs.ts (viewport), whats-new.ts (loader), find/registry.ts, reveal-confirmed.ts, hooks/use-route.ts, components/zoomable-svg.tsx (previews) | merged into lib/store/create-store.ts (createStore, createEmitter) + lib/store/use-store.ts | 9 stores repeated Set + add/delete + notify; singletons stay one per module (R3) | those files | FR-UI-03, -17, FR-TREE-09, -18, FR-FIND-*, FR-HIDDEN-06, FR-VIEW-SVG-02 |
| W1 | find/run.ts and outline/index.ts worker start/idle-stop/error code | merged into lib/workers/lazy-worker.ts:createLazyWorker (+ workers/constants.ts WORKER_IDLE_MS) | Two copies of one lifecycle; the `new Worker(new URL(...))` literals stay in each caller (bundler) | find/run.ts, outline/index.ts | FR-FIND-02, FR-VIEW-OUT-02, NFR-LIMIT-WEB-11, -18 |
| W1 | 9 binary searches: code-window.ts:lowerBound, find/core.ts:lowerBound, line-marks.ts (anchorsBetween, changedSymbols lower), outline/common.ts LineIndex.line, outline/index.ts:activeSymbol, find/dom.ts:firstVisibleRange, find/skip.ts:lineAtViewportTop, find/targets.ts:firstVisible | merged into lib/util/binary-search.ts (lowerBoundBy, lowerBound, upperBound); code-window.ts and find/core.ts keep their exported names as aliases | Duplicates (`>> 1` vs `>>> 1` identical for array indexes) | code-viewer.tsx and tests import the old names unchanged | FR-FIND-04, FR-VIEW-CODE-02, FR-VIEW-OUT-* |
| W1 | review-basket.ts:hash, outline/index.ts:textHash | merged into lib/util/hash.ts:fnv1a36 | Identical FNV-1a; output pinned by a parity test (basket ids are kept) | review-basket.ts, outline/index.ts | FR-REVIEW-*, FR-VIEW-OUT-02 |
| W1 | review-basket.ts:indentOf, line-marks.ts:indentOf; code-window.ts tab default 8 | merged into lib/util/indent.ts (indentWidth, TAB_INDENT_WIDTH, TAB_COLUMN_WIDTH) | Duplicates; the two tab widths stay separate (indent 4, column stops 8) | review-basket.ts, line-marks.ts, code-window.ts | FR-REVIEW-*, FR-CHANGES-* |
| W1 | outline/index.ts:abortError, outline/main-thread.ts:abortError, outline/common.ts inline DOMException, file-cache-core.ts:abortError | merged into lib/util/abort.ts (abortError, throwIfAborted) | Duplicates. file-cache-core's error becomes a DOMException "Aborted" instead of Error "The operation was aborted."; every caller checks only name === "AbortError" | those files | NFR-PERF-OPEN-*, FR-VIEW-OUT-* |
| W1 | web/src/lib/after-paint.ts (file), shiki.ts:afterNextPaint/yieldToPage, print-document.tsx:sleep/frame | merged into lib/util/scheduling.ts; after-paint.ts removed (4 importers retargeted, no shim needed) | Duplicates; timeouts named (AFTER_PAINT_TIMEOUT_MS 300, FRAME_MS 16, PAINT_FALLBACK_MS 100) | shiki.ts, outline/index.ts, use-line-marks.ts, use-version-diffs.ts, print-document.tsx | NFR-LIMIT-WEB-09, FR-PRINT-* |
| W1 | complete.ts:NameCache's own map + TTL, outline/index.ts cache map, whats-new.ts loader cache map | merged into lib/render-cache.ts:LruCache (new `peek`, `has`, optional `ttlMs`/`now`) | Three hand-rolled LRUs. NameCache uses peek, so lookups still do not refresh (same eviction order); expired entries keep their slot as before | complete.ts, outline/index.ts, whats-new.ts | FR-UI-31, NFR-MEM-CAP-03, -04, NFR-LIMIT-WEB-19, -22 |
| W1 | editor-pane.tsx:readPref | merged into lib/prefs.ts:readChoice (tested) | Shorter component; pure pref logic belongs with prefs | editor-pane.tsx | FR-EDITOR-03 |
| W1 | magic strings/numbers: `viewer.*` / `ldv.pdf-options` keys, `ddIdx`, `p`/`hl`/`hll`, PDF params, SSE names, API routes and token headers, TOP=96 (×2), docs URL, 1024-based sizes, time units, 1e12 | named in lib/constants/{storage-keys,url-params,events,units,time,layout,links,http-status}.ts and lib/api/{routes,messages}.ts | Values byte-identical (a test pins the storage keys); CHANGE_SCROLL_OFFSET_PX pairs with the 6rem scroll-margin in globals.css | api.ts, edit-api.ts, roots-api.ts, hiding-api.ts, seen-store.ts, use-events.ts, use-route.ts, paths.ts, history-index.ts, code-theme.ts, panel-size.ts, format.ts, git.ts, change-rules.ts, diff.ts, code-lines.ts, edit-limits.ts, file-cache.ts, app-shell.tsx, editor-pane.tsx, pdf-menu.tsx, print-document.tsx, change-banner.tsx, basket-targets.tsx, hidden-files-dialog.tsx | FR-UI-03, -12, -14, -16, FR-TREE-03, -04, -08, FR-EDITOR-03, FR-PRINT-02, NFR-LIMIT-* |
| W1 | complete.ts:decodeEntities (markdown) vs outline/html.ts:decodeEntities | kept separate (not merged) | Behaviour differs: complete's regex caps numeric references at 7 decimal / 6 hex digits and knows 4 names; html's takes any length and 6 names ("&#x0000041;" decodes in one, not the other) | — | — |

### W1 verification (§8, §8.2)

- **Perf check (`SKIP_BUILD=1 PHASES='bundle open code mem'`, TOL 0.15).** There was no recorded `results/P0`, so P0 (01965ba) and W1 were built and run one after the other on the same machine. The mem phase ran twice for each, giving three W1-vs-P0 pairs in all.
  - **Bundle, open and code:** no flags. Static JS is +6.6 KB (+0.07%) and first-load JS +2.3 KB (+0.1%).
  - **Memory after GC is unchanged** (within 0.1 MB in every pair): S1-idle-gc, S5-after-2min-README-gc, S4-big-idle-gc and S3-after-leaving-tables-gc.
  - **Flags, all on heap or DOM counts taken before GC:**

    | Metric (before GC) | P0 | W1 (three runs) | Flagged |
    |---|---|---|---|
    | S1-idle js_heap_used | 20.4 / 20.5 MB | 19.6, 24.1, 24.2 MB | 2 of 3 runs |
    | big S3-csv-first-page js_heap_used | 34.6 / 35.4 MB | 44.4, 38.1, 43.7 MB | 2 of 3 runs, higher in all 3 |
    | S5-mid-navigation and S5-after-2min dom_nodes | — | — | different runs each time |

    Two identical W1 runs flag each other on the same kind of metric (+19% to +36%), and P0 flags against the committed baseline on S1-idle heap too. Tab renderer footprint stays within ±6%. This is garbage that can still be collected, or GC timing, not memory kept. Still, the higher csv-first-page heap before GC is open: it needs sign-off, or a look in W2 or phase F.
- **Browser smoke checks** (a temporary Playwright script, headless Chrome, a fresh data dir). All pass on both W1 and P0:
  - **FR-TREE-03:** Sort by Modified reorders the tree, is stored as `viewer.sort=mtime` and survives a reload.
  - **FR-HIDDEN-07:** right-click Hide shows the "Hidden z.md" toast and the row leaves the tree.
  - **FR-HIDDEN-06:** the second tab drops the row and shows "1 hidden" through SSE. The dialog eye toggles at once, rolls back when `/api/hiding/update` returns 500 (with an error toast), then applies, and the row comes back in the second tab.
