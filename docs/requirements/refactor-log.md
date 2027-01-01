# Refactor log: removed, merged and moved code

One row per deleted function or file, merged duplicate, or shim, grouped by phase (see the refactor
plan, section 9). Phase F reviews every table. Each phase appends its own `## <phase>` section.

## S1

Test paths in this section are relative to `server/tests/`.

Server tests regrouped by feature, shared helpers in a `helpers/` package, pytest in
`--import-mode=importlib` with `pythonpath = ["server/tests"]`. No `server/deltadeck` change. No shims:
under importlib mode `from conftest import` cannot work, so every importer moved in the same commit.
Collected tests: 462 before and after (same test ids; 461 passed, 1 skipped).

| Phase | What (old path:symbol) | Action (removed / merged into / shim) | Why (which of the 4 questions) | Dependents updated | FR/NFR checked |
|---|---|---|---|---|---|
| S1 | `conftest.py`: running, wait_until, free_port, start_server, stop_server | moved to `helpers/server.py` | Needed (most test files). Shorter: conftest keeps fixtures only | all importers | all server FR rows (test count) |
| S1 | `conftest.py`: write, snapshot_fs, case_insensitive | moved to `helpers/fs.py` | Needed (most test files) | all importers | as above |
| S1 | `conftest.py`: write_hiding, write_hiding_v1 | moved to `helpers/hiding.py` | Needed (hiding, hidden, server.running) | importers, `helpers/server.py` | FR-HIDE, FR-HIDDEN |
| S1 | `conftest.py`: make_store, editing, store_of | moved to `helpers/store.py` | Needed (edit, search, reconcile tests) | all importers | FR-EDIT, FR-SEARCH, FR-LIVE |
| S1 | `test_roots.py`: outer, post, canon, FakePicker, files | moved to `helpers/roots.py` (`files` renamed `tree_files`) | Needed: imported by hiding, seen, hidden and docx tests (cross-test imports break under importlib) | hiding, seen, docx, roots tests | FR-API-08…16 |
| S1 | `test_roots.py`: ORIGIN | removed | Not needed: no reader anywhere | none | — |
| S1 | `test_git.py`: GIT, g; `test_hiding.py`: GIT, needs_git, g; `test_hidden.py`: GIT, g | merged into `helpers/git.py` (GIT, needs_git, g) | Duplicates. hiding/hidden `g` differed only in the commit author name ("A" vs "Ann Author"), which no hiding test reads | git, hiding, docx tests | FR-GIT, FR-HIDE, FR-HIDDEN |
| S1 | `test_git.py`: files_of | moved to `helpers/git.py` | Needed by the three git/ files | git/ tests | FR-GIT |
| S1 | `test_hiding.py`: _batch; `test_hidden.py`: _batch | merged into `helpers/store.py:apply_batch` | Identical duplicates | hiding/ tests | FR-HIDE, FR-LIVE |
| S1 | `test_hiding.py`, `test_hidden.py`: autouse _no_user_excludes | merged into `hiding/conftest.py` (autouse) | Identical duplicates; hiding/ holds exactly the tests that had it | hiding/ tests | FR-HIDE, FR-HIDDEN |
| S1 | `test_hiding.py`: fixtures tree, c, repo, app_repo; helpers upd, state, files, items, rows, counts, search, drain, started | fixtures to `hiding/conftest.py`; helpers to `helpers/hiding_api.py` | Shared by the split hiding files | hiding/ tests | FR-HIDE |
| S1 | `test_hidden.py`: repo fixture, tree | `hiding/conftest.py:ignored_repo`; `helpers/hiding_api.py:tree_of` | Renamed so they do not clash with the hiding `repo` fixture and `tree` fixture in the same folder | hiding/test_hidden_*.py | FR-HIDDEN, FR-API-02, -03 |
| S1 | `test_desktop.py`: free_port | removed (uses `helpers.server.free_port`) | Identical duplicate | desktop/ tests | FR-DESK-PY |
| S1 | `test_desktop.py`: TOKEN, FAKE_PDF, FakeBridge, ok_pdf | moved to `helpers/bridge.py` | Shared by the split desktop files | desktop/ tests | FR-DESK-PY, FR-DESK-BRG |
| S1 | `test_docx.py`: W_NS | merged into `helpers/docx_build.py:W` | Same namespace string defined twice | documents/test_docx_package_limits.py | FR-READ |
| S1 | `test_docx.py`: autouse fresh_cache | `documents/conftest.py:fresh_docx_cache`, used via `pytestmark = usefixtures` | Not autouse in the folder: test_pdf and test_table_paging never had it | documents/test_docx_*.py | FR-READ, FR-VIEW-DOCX-01 |
| S1 | `test_docx.py`: RICH_BODY, RICH_RELS, rich | moved to `helpers/docx_build.py` | Shared by test_docx_markdown and test_docx_cache | documents/ tests | FR-READ |
| S1 | `docx_build.py` | moved to `helpers/docx_build.py` | Needed (docx and search tests) | importers | FR-READ, FR-SEARCH |
| S1 | `test_search_index.py`: MB, make_index, paths, rescan, bump; fixture idir | helpers to `helpers/search.py`; idir to `search/conftest.py` | Needed: test_complete imported them from a test module | search/ tests | FR-SEARCH |
| S1 | `test_reconcile.py`: tree, Clock, FakeStore, _noop, rec_for, step | moved to `helpers/watch.py` (`tree` renamed `store_tree`, `_noop` made public as `noop`) | Shared by the three watch/ files | watch/ tests | FR-LIVE |
| S1 | `test_seen.py`: seen_post, load, snap; fixtures two, c | helpers to `helpers/seen.py`; fixtures to `seen/conftest.py` | Shared by the two seen/ files | seen/ tests | FR-SEEN |
| S1 | `test_roots.py`: fixture two | `roots/conftest.py` | Shared by the roots/ files | roots/ tests | FR-API-08…16 |
| S1 | `test_git.py`: fixture repo | `git/conftest.py` | Shared by the git/ files | git/ tests | FR-GIT |
| S1 | `test_hiding.py` (1442 lines) | split into `hiding/test_{rules,persistence,gate,live,builtins_choices,tree_listing,git_toggle,dotfiles,tracked,misc_regressions}.py` | Over the 400-line test limit (baselined) | size baseline entry removed | FR-HIDE, FR-API-02 |
| S1 | `test_hidden.py` | split into `hiding/test_hidden_gitignored.py`, `hiding/test_hidden_listing.py` | Over the 300-line warning | — | FR-HIDDEN, FR-API-03 |
| S1 | `test_search_index.py` | split into `search/test_{query,index_live,selection,storage}.py` | Over the 400-line limit (baselined) | size baseline entry removed | FR-SEARCH, FR-API-16 |
| S1 | `test_reconcile.py` | split into `watch/test_{watch_loop,intervals_mounts,reconciler}.py` | Over the limit (baselined) | size baseline entry removed | FR-LIVE |
| S1 | `test_docx.py` | split into `documents/test_docx_{markdown,sanitize,package_limits,cache}.py` | Over the limit (baselined) | size baseline entry removed | FR-READ, FR-VIEW-DOCX-01 |
| S1 | `test_roots.py` | split into `roots/test_{switcher,picker,gate}.py` | Over the limit (baselined) | size baseline entry removed | FR-API-08…16, FR-CLI |
| S1 | `test_seen.py` | split into `seen/test_db.py`, `seen/test_routes.py` | Over the 300-line warning | — | FR-SEEN |
| S1 | `test_git.py` | split into `git/test_{status,blob_blame,detect}.py` | Over the 300-line warning | — | FR-GIT, NFR-COMPAT-07 |
| S1 | `test_desktop.py` | split into `desktop/test_{bridge_client,pdf_via_bridge,ready_and_shutdown}.py` | Over the 300-line warning | — | FR-DESK-PY, FR-DESK-BRG, FR-DESK-PDF |
| S1 | the other 17 test files | moved unchanged into `api/`, `fs/`, `edit/`, `search/`, `tree/`, `documents/`, `packaging/` (`test_installer.py` now resolves `install.sh` with `parents[3]`) | Feature folders | ruff baseline keys re-pointed | all server FR rows |
| S1 | unused imports (`test_desktop.py` contextlib, `test_edit_integrity.py` TestClient, and ones left by the splits); unsorted import blocks (25 I001 findings in 22 files) | removed / sorted by `ruff check --fix --select F401,I001` | Not needed; behaviour-neutral | ruff baseline shrank (I001 and F401 gone from server/tests) | — |

## D1

| Phase | What (old path:symbol) | Action (removed / merged into / shim) | Why (which of the 4 questions) | Dependents updated | FR/NFR checked |
|---|---|---|---|---|---|
| D1 | `desktop/src/server-process.ts:ServerProcess.running` (getter) | removed | Needed? No: no caller in `src/`, only two test assertions. | `test/server/server-process.test.js` asserts `server.child === null` after stop instead | FR-DESK-SRV-05, -06, -09; NFR-REL-10 |
| D1 | `desktop/src/server-process.ts:REPO_DIR` (export) | export removed; constant kept private in `server/command.ts` (now `__dirname/../../..` for `dist/server/`) | Needed as an export? No importer. Breaks? The dev repo path, so the extra `..` is pinned by the dev e2e smoke and `npm start`. | none | FR-DESK-SRV-02, -03 |
| D1 | `desktop/src/server-process.ts:command()` / `uiDir()` / `openLog()` / `freePort()` | split into `server/command.ts` (`serverCommand`, `uiDir`), `server/server-log.ts` (`openLog`), `server/free-port.ts` | Shorter: `server-process.ts` keeps the child lifecycle only. | `main.ts`, tests | FR-DESK-SRV-01…07 |
| D1 | `desktop/src/server-process.ts:logsDir/logFile/dataDir` + the two `mkdirSync(dataDir(), {mode: 0o700})` (`main.ts` Open Data Folder, `server-process.ts` start) | merged into `storage/paths.ts` (`ensureDataDir`, `PRIVATE_DIR_MODE`) | DRY. The logs dir and JSON parents stay without a mode (behaviour unchanged). | `app/shell-actions.ts`, `server/server-process.ts`, `server/server-log.ts`, tests | FR-DESK-MENU-09, FR-DESK-SRV-03, -07; NFR-SEC-15 |
| D1 | `desktop/src/settings.ts:readJson/writeJson/userFile` | moved to `storage/json-file.ts` | Shared by settings and window state; `window-state.ts` no longer imports from `settings.ts`. | `storage/settings.ts`, `storage/window-state.ts` | FR-DESK-SET-02, -03; NFR-REL-05, -06 |
| D1 | `desktop/src/bridge.ts:parsePdfRequest`, `num`, `str`, `HttpError` | split into `bridge/pdf-request.ts` (+ the `PdfRequest` type from `pdf.ts`) and `bridge/http-error.ts` | Shorter: HTTP plumbing vs /pdf validation. Same messages and statuses. | `bridge/http.ts`, `bridge/pdf-render.ts`, tests | FR-DESK-BRG-01…06 |
| D1 | `desktop/src/pdf.ts:within` | moved to `bridge/within.ts` | Generic helper, tested on its own. | `bridge/pdf-render.ts`, `test/bridge/within.test.js` | FR-DESK-PDF-06; NFR-REL-15 |
| D1 | `desktop/src/pdf.ts` duplicate "print page unavailable…" template (2 sites) | merged into `constants/messages.ts:printPageUnavailable(status)` | DRY; text byte-identical. | `bridge/pdf-render.ts` | FR-DESK-PDF-03 |
| D1 | `desktop/src/security.ts:viewerOrigin/setViewerOrigin/getViewerOrigin/sameOrigin` | moved to `security/origin.ts` | Bridge and PDF code need the origin without the Electron hardening. | `bridge/*`, `main.ts`, tests | FR-DESK-SEC-05, -11 |
| D1 | `desktop/src/main.ts` `mainWindow ? dialog.showX(mainWindow, o) : dialog.showX(o)` (3 sites) | merged into `app/dialogs.ts` `showMessageBox` / `showOpenDialog` | DRY. | `app/dialogs.ts` | FR-DESK-SRV-08, FR-DESK-SET-01, FR-DESK-BRG-04 |
| D1 | `desktop/src/main.ts` `mainWindow?.webContents.executeJavaScript(…).catch(…)` (3 sites) | merged into `app/window.ts:runInPage` | DRY. The script is now built before the null check (pure, closed-list input: no visible change). | `main.ts` menu actions, `runCommand` | FR-DESK-MENU-02, -04, -05, FR-DESK-NAV-01 |
| D1 | `desktop/src/main.ts` window state (`mainWindow`, `viewerUrl`, `skipUnloadPrompt`, `createWindow`, `showWindow`, relaunch reload) | moved to `app/window.ts` (`loadViewer` holds the skip-prompt reload) | `main.ts` keeps lifecycle only (plan §2.5). | `main.ts`, `app/dialogs.ts` | FR-DESK-WIN-01…07, FR-DESK-SRV-10 |
| D1 | `desktop/src/main.ts` `showLogs` + Open Data Folder | moved to `app/shell-actions.ts` | Lifecycle-only `main.ts`. | `main.ts`, `app/dialogs.ts` | FR-DESK-MENU-09 |
| D1 | `desktop/src/menu.ts:HOMEPAGE` | moved to `constants/app.ts` | Constants home. | `main.ts`, `app/menu.ts` | FR-DESK-LIFE-05 |
| D1 | `desktop/src/user-data.ts:APP_DIR` + `main.ts` "DeltaDeck" literals (3) | merged into `constants/app.ts:APP_NAME` | DRY; same value. | `storage/user-data.ts`, `main.ts`, `app/window.ts` | FR-DESK-LIFE-03, -04 |
| D1 | `"127.0.0.1"` literals (7 code sites in bridge, security, server-process, main) | merged into `constants/net.ts:LOOPBACK_HOST` (the ready-line regex keeps its literal) | DRY; same value. | those modules | FR-DESK-BRG-01, FR-DESK-SEC-03, FR-DESK-SRV-01 |
| D1 | `desktop/src/page-events.ts` event names + closed lists; `web/src/lib/app-keys.ts` `APP_COMMAND_EVENT`/`APP_COMMANDS`; `web/src/lib/find/registry.ts` `FIND_EVENT`/`FindAction`; `web/src/components/root-switcher.tsx` `PICK_FOLDER_EVENT` | merged into the contract file `desktop/src/shared/contract.ts` = `web/src/lib/desktop/contract.ts` (byte-identical); the web names are re-exports | Plan Q6: one contract, checked by `desktop/test/contract.test.js` and `web/test/desktop-contract.test.ts`. `APP_COMMANDS` was not imported anywhere outside `app-keys.ts`, so it is no longer exported. Values unchanged. | web importers keep their names; desktop tests import from `dist/shared/contract` | FR-DESK-NAV-02, FR-DESK-MENU-02, -04, -05, FR-DESK-SEC-10; NFR-LIMIT-DUP-12, NFR-SEC-22 |
| D1 | no shims | — | Nothing outside `desktop/` imports `desktop/src`. Tests and `e2e/smoke.mjs` (`dist/bridge/pdf-render.js`) were retargeted. | `desktop/test/**`, `desktop/e2e/smoke.mjs` | — |
| D1 | `desktop/package.json` `build` (`tsc -p .` over a stale `dist/`) | now clears `dist/` first (`fs.rmSync`, no shell `rm`) | Breaks? Pre-D1 flat modules (`dist/pdf.js`, …) left in a local `dist/` matched the `dist/**/*.js` packaging glob and shipped as dead code. | none (`test`, `start`, `e2e`, `scripts/dist.mjs` all go through `build`) | FR-DIST-PKG-10 |
| D1 | `desktop/scripts/make-icon.js` `1024` (×5), `300`; `after-pack.js` Mach-O magic list, `200` (×2) | named in-file: `ICON_SIZE`, `RENDER_SETTLE_MS`, `MACHO_MAGICS`, `CODESIGN_BATCH` (plan §4.3) | Nicer; values unchanged. Kept in-file: the scripts are standalone CommonJS run outside `tsc`. | none | FR-DIST-PKG-04, -09 |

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

## W2

Web `lib/` regrouped into feature folders in tracks (plan row W2). Each track moves its tests to
`web/test/<domain>/` (one test file per module) and retargets components' `@/lib/...` imports
itself, so no shims are left at the old web paths. The test glob was already `test/**/*.test.ts`
(W1), and `check-test-imports.mjs` and `ci.yml` needed no change.

### W2 (a): api, edit, roots, hiding, changes

| Phase | What (old path:symbol) | Action (removed / merged into / shim) | Why (which of the 4 questions) | Dependents updated | FR/NFR checked |
|---|---|---|---|---|---|
| W2a | web/src/lib/api.ts (file) | split into api/types/{config,files,hiding,git,search,viewers}.ts, api/raw.ts (rawUrl, rawText, pdfUrl), api/protected-paths.ts, api/files-api.ts (getJson, api); errorMessage moved to api/http.ts; api/index.ts barrel | Needed (46 `@/lib/api` importers, plus 8 relative type imports). The barrel keeps `@/lib/api` working, so components did not change. Tested modules import types from the types file directly | search-coverage.ts, tree.ts, tree.test.ts (type imports) | FR-UI-*, FR-API (client), NFR-PERF-OPEN-* |
| W2a | complete.ts:ProjectName, ProjectNames | moved to api/types/search.ts | /api/complete response shapes live with the other API types. This also removes the api.ts → complete.ts import | edit/complete.ts | FR-EDITOR-10 |
| W2a | complete.ts (file) | moved to edit/complete.ts, not api/complete.ts as the plan says | It holds the editor's completion helpers (name cache, link targets, heading slugs), not API code. Its only importer is components/edit/completions.ts | completions.ts, edit/complete.test.ts | FR-EDITOR-10, NFR-LIMIT-WEB-19 |
| W2a | edit-api.ts (file) | split into edit/edit-api.ts (limits, types, token, editApi), edit/load-for-edit.ts (loadEditable), edit/upload-rules.ts (uploadProblem) | Smaller files, one job each | app-shell, editor-pane, file-ops, history-sheet, trash-sheet, edit-context | FR-EDITOR-*, FR-OPS-* |
| W2a | edit-api.ts: re-exports of name-rules (foldName, nameRules, utf8Length, validateName, validatePath, NameRules) and EDIT_MAX_BYTES | removed | Shorter. Importers now import from edit/name-rules.ts. Nothing imported EDIT_MAX_BYTES through edit-api | editor-pane, file-ops, trash-sheet, edit-context | FR-OPS-02, FR-EDITOR-01 |
| W2a | edit-limits.ts (file) | moved to edit/constants.ts (EDIT_MAX_BYTES), which also names MAX_NAME_BYTES=255, AUDIT_DEFAULT_LIMIT=50 and MAX_DUPLICATE_TRIES=100 | Per-feature constants (plan §4.2). file-ops-plan's local DUPLICATE_NUMBER_LIMIT became MAX_DUPLICATE_TRIES. Values and messages are unchanged ("max 255 bytes" stays literal) | edit-api, editor-lang, name-rules, file-ops-plan, editor-lang.test.ts | NFR-LIMIT-SRV-17, NFR-LIMIT-DUP-03, FR-OPS-02 |
| W2a | name-rules.ts, editor-lang.ts, json-problem.ts, file-ops-plan.ts, pasted-images.ts | moved to edit/ | Feature folder. Still alias-free (relative `.ts`) | components (imports), tests | FR-EDITOR-01, -07, -12, FR-OPS-02, FR-TREE-13, FR-HIDDEN-08, -09 |
| W2a | roots-api.ts | moved to roots/roots-api.ts | Feature folder | root-switcher, app-shell, use-change-tracker, hiding/api | FR-UI-02, -25 (roots) |
| W2a | hiding-api.ts (file) | split into hiding/api.ts (requests, queue, batches), hiding/state-store.ts, hiding/events.ts, hiding/optimistic.ts, hiding/constants.ts (PATH_BATCH, COUNT_BATCH, OWN_ECHO_MS, OPTIMISTIC_MAX_MS) | Plan target. Each store stays a single module-level instance (R3). optimisticHide, unhideOptimistic and settleOptimistic are now exported so hiding/api can use them | app-shell, hidden-files-dialog, hide-menu | FR-HIDDEN-06, FR-TREE-18, NFR-LIMIT-WEB-28, NFR-LIMIT-HID-05, NFR-LIMIT-DUP-09 |
| W2a | hiding-api.ts:hidingState() | removed | Not needed: nothing called it (grep over web, desktop and site). useHiding and setHidingState stay | — | FR-HIDDEN-06 |
| W2a | hidden-items.ts, git-ignored.ts, reveal-confirmed.ts | moved to hiding/ | Feature folder. git-ignored keeps its "use client" | hidden-files-dialog, app-shell, search-dialog, whats-new.tsx, protected-file | FR-HIDDEN-01…05, -09, FR-TREE-09 |
| W2a | seen-store.ts (file) | split into changes/seen-types.ts, changes/seen-transport.ts (needsDigest, HttpError, seenTransport: bodyOf, fitsKeepalive, call), changes/seen-store.ts (openChangeStore) | Smaller files (305 lines before). The request order, token retry, keepalive rule and error swallowing are unchanged. The test suite (11 tests) passes without edits except its imports | use-change-tracker, use-events, seen-store.test.ts | FR-CHANGES-01, NFR-LIMIT-WEB-20 |
| W2a | seen-store.ts: KEEPALIVE_MAX and the keepalive factors; change-rules.ts: 0.001, `* 1000`, `+ 1`; whats-new.ts: loader defaults 3 / 500 / 3000 | named in changes/constants.ts (KEEPALIVE_MAX, JSON_ESCAPE_WORST_FACTOR, UTF8_MAX_BYTES_PER_UNIT, KEEPALIVE_ENVELOPE_BYTES, MTIME_EPSILON_S, MTIME_EPSILON_MS, FEED_CONCURRENCY, FEED_CACHE_MAX, FEED_RETRY_MS) plus constants/time.ts MS_PER_SECOND | Per-feature constants (plan §4.2). Values are byte-identical | seen-transport, change-rules, whats-new, seen-store.test.ts | NFR-LIMIT-WEB-17, -20, -22, FR-CHANGES-08 |
| W2a | change-rules.ts, whats-new.ts | moved to changes/ | Feature folder | components (imports), tests | FR-TREE-07, FR-CHANGES-06…11 |
| W2a | test/util/api-http.test.ts, test/editor-helpers.test.ts | split into test/api/{query,http,token-retry}.test.ts and test/edit/{json-problem,pasted-images}.test.ts | Tests mirror their source module. The same 16 tests | — | FR-EDITOR-07, -12 |
| W2a | app-shell.tsx, editor-pane.tsx, file-ops.tsx: multi-line AlertDialog import | joined onto one line | The split imports added 2 lines to each file, and the size baseline may only shrink (net −7 each, baseline lowered) | — | — |

**Verification (W2 a).**
- **FR/NFR checked:** FR-EDITOR, FR-OPS, FR-HIDDEN, FR-UI (roots), and the NFR-LIMIT-WEB rows for this track (-17, -19, -20, -22, -28). The Code and Tests columns now point at the new paths, and the component line references that moved were renumbered.
- **Checks:**
  - web: 357/357 tests, lint 229 warnings (limit 230), typegen, tsc and build all pass.
  - pytest: 462 passed. check-ruff is within its baseline. check-sizes passes with the baseline shrunk. check-test-imports: 147 files, no `@/` imports.
  - desktop: 27/27 tests, typecheck passes.
- **Bundle baseline** (`PHASES=bundle`, ports 8850+, before f201ecf vs after, summarize TOL 0.15): no `REGRESSION?`. Static JS is +448 B (+0.005%) and first-load JS +856 B decoded (+0.04%), from the extra module boundaries. The file count is unchanged (167).
- **Left for X1:** docs/development.md:236-242 still names src/lib/{change-rules,whats-new,seen-store}.ts.
