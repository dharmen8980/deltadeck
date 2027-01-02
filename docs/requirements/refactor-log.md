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

## S2

New `server/deltadeck/core/` (units, layout, errors, atomic, hashing, sqlite, proc; imports nothing
from `deltadeck`) and `server/deltadeck/fs/pathnames.py`. Callers switched in place. No values,
messages, statuses or file modes changed. No shim was needed: `errors.py` keeps `HttpError` as a
re-export (it stays a module until S3), and `config`/`paths` still expose `fold`, `canonical_path`,
`path_within` and `root_key` because they import them (tests import them from `config`; the
`config/__init__` barrel keeps them in S6).

| Phase | What (old path:symbol) | Action (removed / merged into / shim) | Why (which of the 4 questions) | Dependents updated | FR/NFR checked |
|---|---|---|---|---|---|
| S2 | `config.py:write_private_json`, `recovery.py:_write_json` | merged into `core/atomic.py:write_json_atomic(path, data, *, private=False)` | Duplicates that differed only in mode: `private=True` keeps O_EXCL\|O_NOFOLLOW, file 0600, dir created 0700 (state.json, hiding.json); the default keeps recovery's plain open (manifests, root.json) | config.save_state, hiding.save_prefs, recovery History/Trash, edit._check_marker, tests/helpers/hiding.py | FR-API-14, FR-SEC-11, FR-EDIT-13, NFR-REL-05, NFR-SEC-15 |
| S2 | `recovery.py:_read_json`, `config.load_state` inline read | merged into `core/atomic.py:read_json_dict` | Same read-dict-or-None logic twice | recovery, edit, config | FR-API-14, FR-EDIT-08, -13 |
| S2 | `recovery.py:sha256_file` | removed | Not needed: no caller (the plan listed it for `core/hashing`; nothing would use it) | none | — |
| S2 | `edit.py:_sha_of`; `hashlib.sha256(...).hexdigest()` in edit, recovery, seen, file_routes, config.root_key | merged into `core/hashing.py` (`sha256_hex`, `sha256_stream`) | Duplicates | edit, recovery, seen, file_routes, fs/pathnames.root_key | FR-EDIT-*, FR-SEEN-*, FR-READ (`/api/text` sha256) |
| S2 | copy-and-hash loops in `edit.py:_atomic_write` and `recovery.History.save`; `recovery.COPY_CHUNK` | merged into `core/hashing.py:copy_hashed` + `COPY_CHUNK` (1 MB) | Identical loops | edit, recovery | NFR-REL-01, FR-EDIT-08 |
| S2 | `seen.py:_tx`, `_is_full`; sqlite connect + WAL pragmas in search and seen | merged into `core/sqlite.py` (`open_db`, `use_wal`, `transaction`, `is_disk_full`, `SQLITE_BUSY_TIMEOUT_S`, `WAL_PRAGMAS`) | Duplicates. Split into `open_db` + `use_wal` (not the plan's single `open_wal`) because search sets cache/mmap/temp pragmas first and skips WAL for `:memory:`; search's `_check` keeps `check_same_thread=True` as before | search, seen | FR-SEEN-10, NFR-REL-08, -14, NFR-LIMIT-SRCH-14, NFR-COMPAT-08 |
| S2 | `git.py:_kill` and `run_git`'s Popen/selector loop | merged into `core/proc.py` (`run_capped`, `kill_quietly`, `KILL_WAIT_S`, `READ_CHUNK`; SpawnError/ProcTimeout/OutputTooLarge) | Needed by git only today, but it is the generic capped child; `run_git` maps the three exceptions to the same GitError 503/504/413 messages | git | FR-GIT-08, NFR-REL-11, NFR-SEC-17 |
| S2 | `reconcile.py:63` (`mount` with timeout=5), `roots._run_dialog` | kept | Not the same shape: `subprocess.run` for one short read, and an asyncio child; neither kills a group or caps output. Naming the 5 s would grow reconcile.py past its size baseline, so it waits for S5 | — | FR-API-15 |
| S2 | `readers.py:KB, MB` (imported by docx, the wrong direction) and ~25 inline `1024 * 1024` / `64 * 1024` sites | merged into `core/units.py` (`KB`, `MB`) | Duplicates; same numbers | app, config, desktop, docx, edit, file_routes, git, readers, roots, search, seen | NFR-LIMIT-* (values unchanged) |
| S2 | `errors.py:HttpError` | moved to `core/errors.py`; `errors.py` re-exports it | Bottom of the import graph (recovery, docx, pdf, git, paths, edit need it without FastAPI) | recovery, docx, pdf, git, paths, edit, roots | FR-API-06 |
| S2 | `config.STATE_FILE`, `seen.SEEN_FILE`, `hiding.HIDING_FILE`, `search.INDEX_DIR`, `"roots"`, `"history"`, `"trash"`, `"audit.jsonl"`, `"root.json"`, `.deltadeck-tmp-` prefix and the two temp globs | moved to `core/layout.py` (`SEARCH_DIR` replaces `INDEX_DIR`); `seen`/`hiding` still expose their names by import | One place for data-dir names; `DEFAULT_IGNORE` and `ALWAYS_HIDDEN` share `TMP_GLOBS`. `search.INDEX_DIR` removed: only app and roots used it | app, roots, config, recovery, edit, paths | FR-API-14, -16, FR-HIDE-03, -04, FR-EDIT-13, FR-SEEN-10 |
| S2 | `config.py`: fold, root_key, canonical_path, _str_within, _id_within, path_within | moved to `fs/pathnames.py` | Path spelling is not configuration; config imports them back for its own use | paths, search, git, roots, store, edit, hiding | FR-HIDE-20, FR-EDIT-13, FR-SEC-08 |
| S2 | `paths.py`: fold_rel, ancestors; `hiding.py:_fold_rel` | merged into `fs/pathnames.py` (`fold_rel` keeps the no-slash fast path, which returns the same string as hiding's join) | Duplicates; hiding no longer lazy-imports `ancestors` from paths | paths, hiding, hidden, store | FR-HIDE-*, FR-HIDDEN-* |
| S2 | `hidden.py:_nfc`, `hiding.py:_nfc`, `unicodedata.normalize("NFC", …)` in hiding and edit upload names | merged into `fs/pathnames.py:nfc` (skips ASCII, same result) | Duplicates | hidden, hiding, edit | FR-HIDE-*, FR-EDIT-10 |
| S2 | F_GETPATH blocks in `config.canonical_path` and `fsops.fd_path` | merged into `fs/pathnames.py:darwin_fd_path` (`F_GETPATH_BUF` 1024) | Duplicates | fsops, pathnames | FR-SEC-10, NFR-SEC-12 |
| S2 | `tests/packaging/test_packaging.py` patch of `config.sys.platform` | now patches `sys.platform` | config no longer imports `sys` (it was only used by canonical_path) | — | FR-DIST-PYPI (data dir) |

### S2 verification (§8, §8.2)

- **Checks:** pytest 462 passed (462 collected, as before); check-ruff within the baseline (two I001
  entries dropped); check-sizes with the baseline shrunk (config.py left it, 10 other server files
  shrank); check-test-imports ok; web test, lint (230 warnings), typegen, tsc, build; desktop test
  and typecheck. `core/` imports nothing from `deltadeck` (grep), and every `core` module imports
  on its own.
- **FR/NFR:** the S2 rows (FR-EDIT, FR-SEEN, FR-SEARCH, FR-HIDE fold/nfc, FR-GIT proc; NFR-REL-01,
  -05, -08, -11; NFR-SEC-12, -13, -15, -17; NFR-COMPAT-08) pass through their tests. Code columns
  updated for FR-API-06, -14, FR-HIDE-04, -20, FR-GIT-08, FR-EDIT-13, FR-SEEN-10, FR-SEC-11,
  NFR-LIMIT-SRCH-14, NFR-SEC-15, NFR-REL-01, -05, -11, -14.
- **Perf (`SKIP_BUILD=1 PHASES='start lat'`, ports 8800+):** two before/after pairs (base sources
  restored in the same worktree for "before"). Pair 1 flagged `start.cold.big.index_ms` +35%: one
  cold run took 6.6 s, the other 3.7 s (before: 3.7 and 3.9 s). Pair 2 ran while another phase's
  benchmark loaded the machine (load average near 10); there S2 was 42-69% faster on every start
  metric, and `lat.git-status-*.first` flagged +43-50% (244 ms before, 349-366 ms after; pair 1 had
  S2 faster, 92 to 72 ms). Since `run_git` is the one hot path that changed, an interleaved
  microbenchmark of the old and new `run_git` (60 `git status` calls each) gave 59.0 ms vs 59.1 ms
  median. Verdict: noise, no regression. The latency medians were within ±10% or better in pair 1.
- **V-pkg self-check:** the wheel (`uv build --wheel`) has `deltadeck/core/*` and
  `deltadeck/fs/*`. Installed in a fresh venv: `deltadeck --help` and `--self-check` pass, and a
  server started from the wheel serves the UI (`/` 200 with the DeltaDeck title), `/api/config`
  and `/api/tree`. state.json is 0600 in a 0700 data dir, as before. PyInstaller gathers the new
  subpackages through `--collect-submodules deltadeck` (desktop/scripts/build-server.sh); the
  frozen build itself is left for S6/F.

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

### W2 (b): diff, review

| Phase | What (old path:symbol) | Action (removed / merged into / shim) | Why (which of the 4 questions) | Dependents updated | FR/NFR checked |
|---|---|---|---|---|---|
| W2b | web/src/lib/diff.ts (file, 449 lines) | split into diff/line-diff.ts (rows, hunks, normalizeText, onlyWhitespaceChanged, lineChangeCounts, collapseContext), diff/word-diff.ts (diffWordsInLine, intraLineHighlights), diff/markdown-blocks.ts (splitMarkdownBlocks, diffMarkdownBlocks, sectionCount, blockMarks), diff/summary.ts (diffVersions, summarizeChange); diff/index.ts barrel | Needed (10 `@/lib/diff` importers, 4 lib importers). The barrel keeps `@/lib/diff` working, so those components did not change. It re-exports only what diff.ts exported (plus the constants), not the DOM marks, so the same modules reach each chunk | markdown-pipeline.ts, rehype-change-marks.ts, review, line-marks (direct file imports) | FR-CHANGES-02, -04, FR-VIEW-MD-09, NFR-LIMIT-WEB-15 |
| W2b | diff.ts: DIFF_TIMEOUT_MS, SYNC_MAX_CHARS, SYNC_TIMEOUT_MS, WORD_DIFF_MAX_CHARS, BLOCK_DIFF_MAX_CHARS; inline `timeout: 50`, `0.3`, `maxPairs = 1000, budgetMs = 250`, `context = 3`; line-marks.ts: DEFAULTS, REMOVED_KEEP_LINES; review-basket.ts: `timeoutMs: 200`; change-banner.tsx: `maxRows={4000}` | named in diff/constants.ts (plus WORD_DIFF_TIMEOUT_MS, WORD_DIFF_MIN_SAME, INTRA_LINE_MAX_PAIRS, INTRA_LINE_BUDGET_MS, CONTEXT_LINES, LINE_MARKS_DEFAULTS, REVIEW_DIFF_TIMEOUT_MS, DIFF_MAX_ROWS) | Per-feature constants (plan §4.2). Values are byte-identical. REMOVED_KEEP_LINES is no longer re-exported from line-marks (its test imports it from constants) | word-diff, line-diff, line-marks, prompt, change-banner, line-marks.test.ts | NFR-LIMIT-WEB-15, -16, -30 |
| W2b | line-marks.ts (file) | moved to diff/line-marks.ts; changedSymbols, SymbolRange and removedIndent split off to diff/changed-symbols.ts | Smaller files, one job each. Only code-outline.tsx uses changedSymbols | code-outline, code-viewer, text-viewer, use-line-marks, code-marks-dom | FR-CHANGES-06, FR-VIEW-OUT-03, FR-VIEW-TEXT-04 |
| W2b | line-marks.ts:changedSymbols `const lower = lowerBound` | removed (lowerBound called directly) | Shorter; a plain alias | — | FR-VIEW-OUT-03 |
| W2b | rehype-change-marks.ts, code-marks-dom.ts | moved to diff/ | Feature folder. rehype-change-marks stays alias-free (markdown-pipeline and the docx test import it) | docx-viewer, markdown-pipeline, code-viewer, text-viewer, find/skip.ts, find/targets.ts (import lines only) | FR-VIEW-MD-09, FR-CHANGES-06, FR-FIND (skip of the marks UI) |
| W2b | change-banner.tsx:TARGETS, basket-targets.tsx:TARGET, FIRSTS | moved to diff/change-selectors.ts (CHANGE_NAV_TARGETS, REVIEW_TARGETS, REVIEW_FIRSTS), strings byte-identical | The selectors name the DOM contract of rehype-change-marks, code-marks-dom and the text viewer, so they live next to it. The components import them under their old local names, so no other line changed | change-banner, basket-targets | FR-CHANGES-03, FR-REVIEW-01 |
| W2b | review-basket.ts (file, 404 lines) | split into review/hunks.ts (ReviewHunk, markdownHunks, lineHunks, hunkLine, HunkTarget, findHunk, hunkFinder), review/location.ts (headingPath, enclosingSymbols, markdownLocation, lineLocation), review/basket-item.ts (ITEM_MAX_LINES, clipLines, BasketItem, hunkOccurrences, basketItem, groupByFile), review/prompt.ts (PROMPT_INTRO, diffBody, buildPrompt); review/index.ts barrel | Plan target. The 3 importers (basket-context, basket-menu, basket-targets) now import `@/lib/review`. review/targets.ts (targetOf, rightEdge, inView) stays with the component until W4f, as the plan's component table says | basket-context, basket-menu, basket-targets | FR-REVIEW-01…05, NFR-LIMIT-WEB-21 |
| W2b | review-basket.ts: `const hash = fnv1a36` | removed (fnv1a36 called directly) | Shorter; a plain alias. Ids are unchanged (basket-item tests pin them) | — | FR-REVIEW-03 |
| W2b | review-basket.ts:fenceFor `3` | named MIN_FENCE in review/prompt.ts | The CommonMark minimum fence; clears a no-magic-numbers warning | — | FR-REVIEW-04 |
| W2b | test/diff.test.ts (344), line-marks.test.ts (278), review-basket.test.ts (234), rehype-change-marks.test.ts | split into test/diff/{line-diff,word-diff,markdown-blocks,summary,line-marks,changed-symbols,rehype-change-marks}.test.ts and test/review/{hunks,location,basket-item,prompt}.test.ts; the repeated local helpers (numbered lines, joined text, `must`, the normalized line diff) merged into test/helpers/diff.ts | Tests mirror their source module. The same tests (357 in all, unchanged) with the same bodies; helpers are imported under their old local names | docx-hast.test.ts (import path) | all rows above |
| W2b | not done here: SymbolRange / NamedSymbolRange and the implicit-end loop shared by changedSymbols and review enclosing | left in place | The plan puts them in outline/flat.ts (effectiveEnd), which track (e) creates | — | — |
| W2b | not done here: diff/change-nav.ts (jumpToChange) | left in change-banner.tsx | It goes with the change-banner split in W4f (plan component table) | — | — |

**Verification (W2 b).**
- **FR/NFR checked:** FR-CHANGES (-02, -03, -04, -06), FR-REVIEW (-01…-05), and FR-VIEW-MD-09, FR-VIEW-OUT-03 and FR-VIEW-TEXT-04, whose modules moved too. NFR rows: NFR-LIMIT-WEB-15, -16, -21, -30, plus NFR-A11Y-04 (line renumbered). Code and Tests columns now point at the new paths. The change-banner, basket-targets and code-outline line references were renumbered.
- **Checks:**
  - web: 357/357 tests, lint 217 warnings (was 229; limit 230), typegen, tsc and build all pass.
  - pytest: 462 passed. check-ruff is within its baseline. check-sizes passes, with the diff.ts and review-basket.ts entries removed from the baseline. check-test-imports: 163 files, no `@/` imports.
  - desktop: 27/27 tests, typecheck passes.
- **Bundle baseline** (`PHASES=bundle`, ports 8850+, a56aeb9 vs this track, summarize TOL 0.15): no `REGRESSION?`. First-load JS is +681 B decoded (+0.03%). Static JS is +20.2 KB (+0.22%) and the file count is unchanged (167). This comes from how the bundler splits chunks, and it is deterministic, not noise. Before, diff.ts was one module, and the shared chunk it sat in (122 KB) also held the markdown block parser. Now the code and text viewers' chunks each carry their own copy of word-diff, code-marks-dom and the small jsdiff core (61 KB and 24 KB chunks), and the block parser sits only in the markdown chunk. So a code view no longer loads the gfm parser, at the cost of a little duplication across async chunks.
- **open/code (extra check, not required for this track):** three runs were very noisy, with load averages of 5 to 30 from the phases running in parallel. Two before-runs of the same build differed by 15 `REGRESSION?` flags. csv, xlsx and docx, which this track does not touch, slowed by the same factor as everything else, and code.big5000 went from +48% to −23% between runs. One consistent flag, `open.repo.back.code-viewer.tsx` api 3→4 with a long settle, came from the benchmark folder being this worktree. code-viewer.tsx had uncommitted edits, so the change tracker fetched its diff. After committing, the rerun shows api 3 = 3. The last W2 track runs `open code` on a quiet machine.
- **Left for X1:** docs/development.md:236-252 still names src/lib/{diff,rehype-change-marks,line-marks}.ts.

### W2 (c): highlight, shiki

| Phase | What (old path:symbol) | Action (removed / merged into / shim) | Why (which of the 4 questions) | Dependents updated | FR/NFR checked |
|---|---|---|---|---|---|
| W2c | web/src/lib/shiki.ts (file, 349 lines) | split into highlight/fence-langs.ts (EXT_LANG, FENCE_ALIASES, langForFile, langForFence, langsFor), highlight/loader.ts (getHighlighter, LANG_IMPORTS, THEME_IMPORTS, ensureLang, ensureTheme, prepare), highlight/render.ts (semanticPlus, optionsFor, the two caches, cachedHighlight, highlight, highlightLines), highlight/warm.ts (warmHighlighter), highlight/warm-samples.ts (WARM → WARM_SAMPLES); highlight/index.ts barrel | Needed (3 importers: app-shell, code-viewer, markdown-viewer). The barrel re-exports only the names the components used, so each component kept one import line (code-viewer is at its size baseline). The literal `import()` strings of LANG_IMPORTS and THEME_IMPORTS are unchanged, so the grammar and theme chunks are the same (161 chunk files before and after; each grammar and theme in the same number of chunks) | app-shell, code-viewer, markdown-viewer (import lines only) | FR-VIEW-CODE-01, FR-VIEW-MD-05, FR-UI-13, FR-UI-30, FR-UI-31, NFR-SIZE-05 |
| W2c | shiki.ts: `export type { ColorScheme }` | removed | Not needed: nothing imported ColorScheme from shiki (the viewers get it from code-theme-pref's hooks) | — | — |
| W2c | shiki.ts: `export type { ShikiLang }` | re-exported by highlight/index.ts from highlight/languages.ts | code-viewer still imports it with the highlighter | code-viewer | FR-VIEW-CODE-01 |
| W2c | shiki.ts: LruCache `(300, 4_000_000)`, `(12, 24_000_000)`; warm `idle({ timeout: 3000, fallbackMs: 50 })`; highlight-plan.ts: FIRST_LINES, CONTEXT_LINES, SLICE_MS, nextChunkLines `min = 10, max = 2000` | named in highlight/constants.ts (BLOCK_CACHE_MAX_ENTRIES/BYTES, LINES_CACHE_MAX_ENTRIES/BYTES, WARM_IDLE_TIMEOUT_MS, WARM_IDLE_FALLBACK_MS, FIRST_LINES, CONTEXT_LINES, SLICE_MS, CHUNK_MIN_LINES, CHUNK_MAX_LINES) | Per-feature constants (plan §4.2). Values byte-identical. FIRST_LINES and CONTEXT_LINES had no importers outside highlight-plan, so they are no longer exported from it. constants.ts has no imports, so highlight-plan stays alias-free. PAINT_FALLBACK_MS and AFTER_PAINT_TIMEOUT_MS already live in util/scheduling.ts (W1) and stay there | render, warm, highlight-plan | NFR-LIMIT-WEB-07, -08, NFR-MEM-CAP-03 |
| W2c | code-theme.ts, code-theme-pref.ts, semantic-tokens.ts, highlight-plan.ts, languages.ts, code-lines.ts, code-window.ts, highlights.ts | moved to highlight/ (only import paths and path comments changed) | Plan target. The tested ones stay alias-free (relative `../constants`, `../util`, `../outline/run.ts`). code-theme-pref keeps its `@/` imports (untested, 'use client') | file-header, code-editor, code-viewer, markdown-viewer, json-viewer, text-viewer, docx-viewer, use-highlight (import lines); diff/code-marks-dom, find/dom, edit/editor-lang, outline/index (relative paths) | FR-UI-12, FR-UI-13, FR-VIEW-CODE-01…03, FR-VIEW-MD-08, NFR-LIMIT-WEB-01, NFR-MEM-CAP-10 |
| W2c | not done here: code-window.ts `export const lowerBound = lowerBoundBy` | left in place | Unlike the aliases removed in W2b, it is exported: code-viewer and code-window.test.ts import it. Changing them to util/binary-search is a W4 code-viewer edit | — | — |
| W2c | not done here: highlight/code-lines-dom.ts, CODE_COLS_MAX | left for W4 | Both come out of the code-viewer split (plan component table) | — | — |
| W2c | test/{code-theme,code-window,highlight-plan,highlights,languages,semantic-tokens}.test.ts; format.test.ts "code-lines: line hashes and plain lines" | moved to test/highlight/; the code-lines test moved to test/highlight/code-lines.test.ts (format.test.ts keeps the format test) | Tests mirror their source module. Same tests (357 in all, unchanged), same bodies; highlights.test.ts reads globals.css one folder further up | — | FR-VIEW-CODE-03, FR-UI-06 |

**Verification (W2 c).**
- **FR/NFR checked:** FR-VIEW-CODE (-01, -02, -03; -04 and -05 touch only code-viewer lines, which did not move), NFR-SIZE-05 (the bundle-only run does not measure first code open; the chunk set is the same before and after, so the highlighter still loads at start; the last W2 track runs `open`), plus FR-UI-12, -13, -30, -31, FR-VIEW-MD-05, -08, whose modules moved. NFR rows: NFR-LIMIT-WEB-01, -07, -08, NFR-MEM-CAP-03, -10. Code and Tests columns point at lib/highlight/* and test/highlight/*; no component line references moved (import lines were replaced one for one).
- **Checks:**
  - web: 357/357 tests, lint 212 warnings (was 217; limit 230), typegen, tsc and build all pass.
  - pytest: 462 passed. check-ruff is within its baseline. check-sizes passes (no baselined file changed size). check-test-imports: 165 files, no `@/` imports.
  - desktop: 27/27 tests, typecheck passes.
- **Bundle baseline** (`PHASES=bundle`, ports 8850+, 4f2ced6 vs this track, summarize TOL 0.15): no `REGRESSION?`. Static JS and first-load JS are +22 B each (two chunks gain 16 B and 6 B of module boundaries); the file count is unchanged (167). A separate before/after build of `out/_next/static/chunks` has 161 files in both, with each shiki grammar and theme in the same number of chunks.
- **Left for X1:** docs/development.md:266-280 names the moved tests by their old flat file names.

### W2 (d): find, targets

| Phase | What (old path:symbol) | Action (removed / merged into / shim) | Why (which of the 4 questions) | Dependents updated | FR/NFR checked |
|---|---|---|---|---|---|
| W2d | web/src/lib/find/targets.ts (file, 458 lines, size baseline 389) | split into find/targets/shared.ts (FindStatus, FindTarget, FindMark, NONE, status, observe), targets/dom-target.ts (DomTarget), targets/lines-target.ts (LinesTarget), targets/cells-target.ts (CellsTarget), targets/index.ts (targetFor, fallbackSource, type re-exports) | Needed (one importer, components/find/use-find.ts, loaded with the bar). `@/lib/find/targets` now resolves to targets/index.ts, so use-find did not change. The baseline entry is gone (`--update`) | — | FR-FIND-03, -04, -05, -06 |
| W2d | targets.ts: LinesTarget.all / CellsTarget.all loops; the three indexAt bodies | merged into targets/shared.ts groupedRanges (one element lookup per run of matches in the same line or cell) and indexAtMark | Duplicates: the same grouping loop and the same lowerBound(shiftPos(...)) clamp. The early return keeps the "no root or no matches: all null, no lookup built" path as before | lines-target, cells-target, dom-target | FR-FIND-03, -04, -06 |
| W2d | targets.ts: `let uid` | moved into dom-target.ts | Only DomTarget used it | — | — |
| W2d | find/core.ts: CellMatch, CellsText, cellsText, cellMatches, CellFindResult, findInCells | moved to find/cells.ts | Plan target; core.ts is 213 lines (was 286). cells.ts imports findInText from core, not the other way round, so the find worker does not load the cell code | cells-target (relative import) | FR-FIND-06 |
| W2d | find/core.ts: `export { lowerBound }` | removed | An alias of util/binary-search (W1). Its importers were targets.ts (now targets/shared.ts imports util directly) and the "lowerBound" test, which now imports util/binary-search | targets/shared.ts, test/find/core.test.ts | FR-FIND-04 |
| W2d | core.ts FIND_MAX_MATCHES, FIND_BUDGET_MS, `% 256`, `% 64`, `.slice(0, 120)`; run.ts MAIN_THREAD_MAX, FIND_HARD_TIMEOUT_MS; keys.ts SEED_MAX, MENU_ECHO_MS; skip.ts `+ 40 : 56`, `+ 8`; dom.ts `24` (×3), `16`, `0.75`; targets `200`, `30` (×2) | named in find/constants.ts (FIND_MAX_MATCHES, FIND_BUDGET_MS, DEADLINE_CHECK_EVERY, LINE_DEADLINE_CHECK_EVERY, ERROR_MESSAGE_MAX, MAIN_THREAD_MAX, FIND_HARD_TIMEOUT_MS, SEED_MAX, MENU_ECHO_MS, HEADER_GAP_PX, DEFAULT_TOP_INSET_PX, FIND_BAR_GAP_PX, SCROLL_EDGE_PX, VIEWPORT_BOTTOM_PAD_PX, REVEAL_MAX_VIEWPORT_SHARE, DOM_REFRESH_DEBOUNCE_MS, LINES_REFRESH_DEBOUNCE_MS, CELLS_REFRESH_DEBOUNCE_MS) | Per-feature constants (plan §4.2). Values identical. FIND_BAR_GAP_PX and CELLS_REFRESH_DEBOUNCE_MS are added to the plan's list (same kind of value). core, run and keys no longer export these names; only run.ts (core's two) and the keys test (SEED_MAX, MENU_ECHO_MS) imported them. constants.ts imports only constants/units.ts, so the worker and the tested modules stay alias-free | run, keys, skip, dom, core, targets/*; test/find/keys.test.ts | NFR-LIMIT-WEB-11, -13, -14 |
| W2d | web/src/lib/search-coverage.ts | moved to find/search-coverage.ts | Plan target (the search dialog's coverage note) | search-dialog.tsx (import line) | FR-FIND-09, FR-DESK-PY-09 |
| W2d | test/find.test.ts (433 lines, 39 tests); test/search-coverage.test.ts | split into test/find/core.test.ts (23), cells.test.ts (5), keys.test.ts (6), dom.test.ts (3), run.test.ts (1), registry.test.ts (1); opts/re/spans go to test/helpers/find.ts; search-coverage test moved to test/find/ | Tests mirror their source module. cells.test.ts is added to the plan's list because cells.ts is new. Same test bodies and titles (357 in all, unchanged) | — | FR-FIND-01…06, -09 |
| W2d | not done here: find/keys.ts KeyLike, isMacPlatform → keys/ | left for W2 (f) | The keys/ folder (keys.ts, app-keys.ts, platform.ts) is track (f)'s scope; find/keys.ts keeps them until then | — | — |

**Verification (W2 d).**
- **FR/NFR checked:** FR-FIND-01…06 and -09 (code moved); -07, -08 and -10 only touch component lines that did not move. NFR-A11Y-01 is find-bar.tsx:157, unchanged. NFR-LIMIT-WEB-11, -13, -14 point at find/constants.ts; -12 names component timings that did not move. FR-DESK-PY-09 points at find/search-coverage.ts. Code and Tests columns name lib/find/{cells,constants,search-coverage}.ts, lib/find/targets/* and test/find/*.
- **Checks:**
  - web: 357/357 tests, lint 197 warnings (was 212; limit 230), typegen, tsc and build all pass.
  - pytest: 462 passed. check-ruff is within its baseline. check-sizes passes after `--update` dropped the targets.ts entry (33 entries). check-test-imports: 173 files, no `@/` imports.
  - desktop: 27/27 tests, typecheck passes.
- **Bundle baseline** (`PHASES=bundle`, ports 8850+, d94bdb3 vs ae2d7d2, summarize TOL 0.15): no `REGRESSION?`. Static JS is −934 B (the shared range and indexAt helpers). First-load JS is +229 B decoded (+0.01%): skip.ts, which the viewers import eagerly, now imports find/constants.ts. The file count is unchanged (167; 161 chunks), and the find worker is still emitted as its own file.
- **Left for X1:** docs/development.md:247 and :283 name src/lib/search-coverage.ts and test/find.test.ts.

### W2 (e): outline

| Phase | What (old path:symbol) | Action (removed / merged into / shim) | Why (which of the 4 questions) | Dependents updated | FR/NFR checked |
|---|---|---|---|---|---|
| W2e | web/src/lib/outline/csharp.ts (file, 468 lines, size baseline 419) | split into outline/csharp/tokenize.ts (Tok, tokenize), csharp/keywords.ts (ID_START, ID_PART, PUNCT2, MODIFIERS, TYPE_WORDS, NOT_NAMES, ASSIGN, OPEN), csharp/declarations.ts (Scope, Decl, classify, memberAt, isTypeEnd), csharp/outline.ts (outlineCSharp: skipGroup, skipStatement, parseScope) | Needed (loaded by run.ts on the first C# file). memberAt and classify were closures that used no closure state, so they are module functions now. declarations.ts is added to the plan's list: without it outline.ts would be about 240 lines with one 250-line function. keywords.ts is 33 lines, so it needs no size-exempt marker. The baseline entry is gone (`--update`) | run.ts (dynamic import), test/outline/csharp.test.ts | FR-VIEW-OUT-01 |
| W2e | web/src/lib/outline/javascript.ts (file, 421 lines, size baseline 368; `extract()` 265 lines) | split into outline/javascript/parser.ts (JsVariant, parserFor), callees.ts (test, wrapper and export recognizers, stringValue), context.ts (JsContext, createContext), class-members.ts (classBody, objectMembers), statements.ts (visit, bound, testCall, one helper per declaration kind), extract.ts (extract, foldOverloads, outlineJavaScript; re-exports parserFor and JsVariant) | The mutually recursive closures now take a JsContext. `body` calls `visit` through a callback, so class-members does not import statements and the imports only go one way. The 100-line `visit` switch is now `declaration()`, which returns true for "handled" (was `continue`) and false for "descend" (was `break`), plus exportDeclaration, classDeclaration and namespaceDeclaration. The same nodes are visited in the same order and budget.tick() runs the same number of times. context.ts is added to the plan's list. The baseline entry is gone | run.ts (dynamic import), html.ts (extractJs, jsParser), test/outline/javascript.test.ts | FR-VIEW-OUT-01 |
| W2e | web/src/lib/outline/index.ts (212 lines) | split into outline/worker-client.ts (worker jobs, computeHere, computeOutline), cache.ts (outlineCacheKey, cachedOutline, cacheOutline), flat.ts (FlatSymbol, flattenOutline, byLine, activeSymbol); index.ts keeps outlineTargetFor and re-exports these | `@/lib/outline` still resolves to index.ts, so code-outline.tsx and basket-context.tsx did not change. The `new Worker(new URL("./worker.ts", ...))` literal moved with its module, in the same folder, so the outline worker is still emitted as its own file | — | FR-VIEW-OUT-02, NFR-MEM-CAP-04, NFR-LIMIT-WEB-18 |
| W2e | index.ts OUTLINE_MAX_BYTES, OUTLINE_BUDGET_MS, `idle({ timeout: 500 })`, CACHE_MAX; main-thread.ts MAIN_THREAD_STEP_MS; common.ts `& 1023`, `max = 120`, `sliceMs = 10` | named in outline/constants.ts (OUTLINE_MAX_BYTES, OUTLINE_BUDGET_MS, OUTLINE_IDLE_TIMEOUT_MS, MAIN_THREAD_STEP_MS, PARSE_SLICE_MS, BUDGET_TICK_MASK, SYMBOL_NAME_MAX, OUTLINE_CACHE_MAX) | Per-feature constants (plan §4.2). The values are identical. PARSE_SLICE_MS and MAIN_THREAD_STEP_MS are added to the plan's list, and CACHE_MAX is renamed OUTLINE_CACHE_MAX. OUTLINE_MAX_BYTES is still exported from index.ts. constants.ts imports only constants/units.ts, so the worker and the tested modules stay alias-free | index, worker-client, main-thread, common, cache | NFR-LIMIT-WEB-18, NFR-MEM-CAP-04 |
| W2e | csharp tokenizer `k - j < 12`, `slice(i, i + 6)` (×2); javascript `depth > 3`, `depth < 4` | named CHAR_LITERAL_SCAN, STRING_PREFIX_SCAN (csharp/keywords.ts), WRAPPER_DEPTH_MAX, OBJECT_DEPTH_MAX (javascript/callees.ts) | These are language-specific scan limits, so they sit with each language's tables instead of in outline/constants.ts. They clear no-magic-numbers warnings | tokenize, callees, class-members | FR-VIEW-OUT-01 |
| W2e | java.ts and javascript.ts `lines`/`slice`/`make` preludes; html.ts `lines`/`slice` and its inline end-line expression | merged into common.ts nodeHelpers(text) → { lines, slice, endOf, make } | These were duplicates: the make() bodies were character-for-character the same, and html's `lines.line(Math.max(el.from, el.to - 1))` is endOf(el). python.ts only builds a LineIndex, so it stays as it is | java, html, javascript/context | FR-VIEW-OUT-01 |
| W2e | main-thread.ts `abortIf` body `if (signal?.aborted) throw abortError()` | now calls util/abort throwIfAborted(signal) | A duplicate of the W1 helper. It throws the same AbortError | — | FR-VIEW-OUT-02 |
| W2e | not done here: `outlinerFor(parser, extract)` (plan §3.2) | not added | Each `outlineX(text, budget)` is already a one-line call to extract(parseWithBudget(...)). A factory would not make them shorter, and the worker path goes through run.ts's loadOutliner, which is generic already | — | — |
| W2e | not done here: flat.ts SymbolRange / NamedSymbolRange / effectiveEnd (plan §3.2; deferred by W2b) | left in diff/changed-symbols.ts and review/location.ts | The two implicit-end loops differ: review caps a member's end at its parent's end, and changedSymbols does not. Merging them needs a behaviour decision and edits in diff/ and review/, which are outside this track. Left for W4f (code-outline, review) | — | — |
| W2e | not done here: html.ts decodeEntities → util/html-entities.ts (plan §3.2) | left in html.ts | The other copy is in components (complete.ts), so it goes with W3/W4 | — | — |
| W2e | not done here: code-outline.tsx KIND_BADGE → outline/constants SYMBOL_KIND_BADGE | left in the component | It is a component edit, so it goes with the code-viewer split in W4e | — | — |
| W2e | test/outline-{csharp,css,html,java,javascript,python,shell}.test.ts; outline-util.ts; outline-index.test.ts (10 tests) | moved to test/outline/<lang>.test.ts; helper moved to test/helpers/outline.ts (fixture URL now `../fixtures/outline/`); index test split into test/outline/{index,worker-client,common,cache,flat,run}.test.ts | Tests mirror their source module. The test bodies and titles are the same, with 357 tests in all (unchanged) | — | FR-VIEW-OUT-01, -02 |

**Verification (W2 e).**
- **FR/NFR checked:** FR-VIEW-OUT-01 and -02 (code moved). FR-VIEW-OUT-03 and FR-VIEW-TOC-01 are components/toc.tsx and lib/diff/changed-symbols.ts, which are unchanged. NFR-MEM-CAP-04 and NFR-LIMIT-WEB-18 now point at outline/{cache,constants}.ts. Code and Tests columns name lib/outline/{worker-client,main-thread,run,worker,cache,constants}.ts, lib/outline/{csharp,javascript}/* and test/outline/*. No component line references moved, because no component changed.
- **Checks:**
  - web: 357/357 tests. Lint has 189 warnings (was 197; limit 230). typegen, tsc and build all pass.
  - pytest: 462 passed. check-ruff is within its baseline. check-sizes passes after `--update` dropped the csharp.ts and javascript.ts entries (31 entries). check-test-imports: 190 files, no `@/` imports.
  - desktop: 27/27 tests, typecheck passes.
- **Bundle baseline** (`PHASES=bundle`, ports 8850+; ae2d7d2, whose web tree equals d0f2f3a, vs 4011c19; summarize TOL 0.15): no `REGRESSION?`.
  - Static JS: +2,483 B (+0.03%). The JsContext indirection and the per-kind helpers add a little code to the JavaScript (and HTML) outline chunks.
  - First-load JS: +282 B decoded (+0.01%), from the outline barrel's extra module boundaries.
  - Files: 167 before and after (161 chunks). Both worker files (find and outline) are still emitted.
- **Left for X1:** docs/development.md:325 names the `outline-css` test by its old flat file name (now test/outline/css.test.ts).

### W2 (f): files/cache, prefs, layout, keys, markdown, util

| Phase | What (old path:symbol) | Action (removed / merged into / shim) | Why (which of the 4 questions) | Dependents updated | FR/NFR checked |
|---|---|---|---|---|---|
| W2f | web/src/lib/file-cache-core.ts (file, 264 lines) | split by class into files/cache/stamp.ts (Stamp, sameStamp), files/cache/file-store.ts (FileStore), files/cache/shared-requests.ts (SharedRequests), files/cache/prefetch-queue.ts (PrefetchQueue) | Needed (the open-file cache's core). One job per file, each under 115 lines. No shim: its only importers were file-cache.ts and its test | files/file-cache.ts | FR-UI-24, -28, -29, NFR-MEM-CAP-01 |
| W2f | render-cache.ts (LruCache) | moved to files/cache/lru-cache.ts (plan name) | Needed (5 caches: highlight, outline, completions, feed summaries, mermaid). The name now says what it is, and it lives next to the other cache parts | highlight/render.ts, outline/cache.ts, edit/complete.ts, changes/whats-new.ts, mermaid-viewer.tsx | NFR-MEM-CAP-03, FR-VIEW-CODE-* |
| W2f | file-cache.ts `new FileStore(40, 30_000_000, 4_000_000)`, INFO_MAX 200, PREFETCH_MAX 300 KiB, `new PrefetchQueue(2)`, the table cell `+ 8` (×2) | named in files/cache/constants.ts (FILE_CACHE_MAX_ENTRIES, FILE_CACHE_MAX_BYTES, FILE_CACHE_ENTRY_MAX_BYTES, FILE_INFO_MAX, PREFETCH_MAX_BYTES, PREFETCH_CONCURRENCY, TABLE_CELL_OVERHEAD_BYTES) | Per-feature constants (plan §4.2). Values are identical. FILE_INFO_MAX, PREFETCH_*, TABLE_CELL_OVERHEAD_BYTES are added to the plan's list. The plan's NAME_CACHE_MAX, NAME_CACHE_TTL_MS and LINK_OPTIONS_CAP belong to edit/complete.ts (moved by W2a), so they stay there | files/file-cache.ts | NFR-MEM-CAP-01, -02, NFR-LIMIT-WEB-04 |
| W2f | file-cache.ts, paths.ts, tree.ts, format.ts | moved to files/ | Needed (paths: 20 importers; format: 17; tree: 6; file-cache: 12). Content unchanged apart from import paths | 44 components/hooks and 10 lib modules (import lines only) | FR-UI-*, FR-TREE-* |
| W2f | git.ts | moved to git/git.ts | Needed (blame, uncommitted list, header detail). No other git module exists in lib yet; the folder matches the plan tree | file-header, blame-view, uncommitted-source | FR-CHANGES-12…-14 |
| W2f | prefs.ts, layout-prefs.ts | moved to prefs/ | Needed. sidebar-prefs.ts (plan tree) does not exist yet; it comes with the W4 shell split | editor-pane, pdf-menu, app-shell, resize-handle, file-header, highlight/code-theme-pref | FR-UI-* (widths, wrap, theme) |
| W2f | panel-size.ts, sticky-scroll.ts, virtual-rows.ts, table-pager.ts, return-focus.ts | moved to layout/ | Needed (each has 2 or more importers). table-layout.ts (plan tree) is extracted from data-table.tsx in W4e | resize-handle, toc, file-header, app-shell, docx/markdown viewers, use-highlight, data-table, csv/xlsx viewers, table-pager.tsx, history/trash sheets, file-ops | FR-VIEW-TABLE-*, NFR-A11Y-* |
| W2f | sticky-scroll.ts defaults 72 / 2500 / 15000 | named in layout/constants.ts (STICKY_OFFSET_PX, STICKY_QUIET_MS, STICKY_MAX_MS) | Plan §4.2 layout values. Same values; clears 3 no-magic-numbers warnings | — | NFR-LIMIT-WEB-33 |
| W2f | table-pager.ts `PAGE_OFFSET_MAX = 10 ** 12` | written `1e12` | The same number (`10 ** 12 === 1e12`). It clears 2 no-magic-numbers warnings without a second name for a constant that already has one | — | NFR-LIMIT-WEB (table pager) |
| W2f | keys.ts, app-keys.ts; find/keys.ts KeyLike, isMacPlatform | moved to keys/keys.ts and keys/app-keys.ts; KeyLike and isMacPlatform moved out of find/keys.ts into keys/keys.ts, not into a separate keys/platform.ts as the plan tree says | Shorter: keys.ts held one 5-line function, and the 2 components that import isMacPlatform from the new place (app-shell, code-editor) already imported isTypingTarget, so each keeps one import line (a separate platform.ts would have grown both past their size baselines). app-keys.ts no longer imports a type from find/. menuEchoFilter stays in find/keys.ts (the plan does not move it) | app-shell, code-editor, file-header, find-controller, find/keys.ts, keys/app-keys.ts | FR-KEYS-01…-03, FR-FIND-01 |
| W2f | clipboard.ts, tsv.ts, digest.ts | moved to util/ | Needed; plan tree. digest's hex radix `16` is named HEX_RADIX locally (one use) | file-tree, editor-pane, file-ops, basket-targets, basket-menu, file-header, data-table, use-change-tracker, edit/load-for-edit | FR-UI (copy), FR-VIEW-TABLE (copy as TSV), FR-CHANGES (digests) |
| W2f | docx-hast.ts, markdown-pipeline.ts | moved to markdown/docx-hast.ts and markdown/pipeline.ts | Needed. The plan tree's markdown/hast.ts has no source yet; "pipeline" names what the module is (the viewer's remark/rehype plugin list and image policy) | docx-viewer, markdown-viewer | FR-VIEW-MD-01, -04, FR-VIEW-DOCX-* |
| W2f | mermaid-safety.ts | moved to diagrams/mermaid-sanitize.ts (plan tree name) | Needed (mermaid-viewer). The other diagrams/* modules are extracted from zoomable-svg and mermaid-viewer in W4e | mermaid-viewer | FR-VIEW-MMD-02 |
| W2f | history-index.ts | stays at the lib root | The plan allows it (root or keys/). It is navigation state for hooks/use-route.ts, not a key binding, so keys/ would not fit better | — | FR-UI-03, -04 |
| W2f | test/file-cache-core.test.ts (10 tests) | split into test/files/cache/{file-store,shared-requests,prefetch-queue}.test.ts | Tests mirror their source module. Titles and bodies unchanged | — | FR-UI-24, -28, -29 |
| W2f | file-cache-core.test.ts and changes/whats-new.test.ts `deferred()` | merged into test/helpers/deferred.ts | Two character-for-character copies; now used by 3 test files | shared-requests, prefetch-queue, whats-new tests | — |
| W2f | test/{render-cache,tree,format,git,prefs,panel-size,virtual-rows,table-pager,app-keys,tsv,docx-hast,markdown-pipeline,mermaid-safety}.test.ts | moved to test/files/cache/lru-cache, files/{tree,format}, git/git, prefs/prefs, layout/{panel-size,virtual-rows,table-pager}, keys/app-keys, util/tsv, markdown/{docx-hast,pipeline}, diagrams/mermaid-sanitize (.test.ts) | Mirror of lib/. 357 tests before and after | — | as above |
| W2f | not done here: test/desktop-contract.test.ts → test/desktop/contract.test.ts | left in place | web/src/lib/desktop/contract.ts and desktop/src/shared/contract.ts must stay byte-identical, and both name this test file in their header comment. Moving it means editing the desktop copy too, which is outside this track | — | — |
| W2f | not done here: test/navigation-guard.test.ts, test/history-index.test.ts | left in place | They test hooks/use-route.ts and the root-level history-index.ts, not a module this track moved | — | — |
| W2f | not done here: files/paths.ts additions (extOf, splitName, forEachAncestor, `\`-aware basename), files/format.ts plural helpers, util/{math,html-entities,download}.ts, files/{tree-filter,file-kinds,mime,file-info}.ts (plan §3.2, §2.3) | not added | Each needs edits in components (file-ops, trash-sheet, whats-new, root-switcher, zoomable-svg, pdf-menu, complete) or pulls code out of components, which is W3/W4 work | — | — |

**Verification (W2 f).**
- **FR/NFR checked:** FR-UI-03, -04, -24, -28, -29 and the pref/width rows; FR-KEYS-01…-03; FR-FIND-01 (find/keys.ts lost KeyLike/isMacPlatform only); FR-VIEW-MD-01, -04, FR-VIEW-MMD-02, FR-VIEW-DOCX, FR-VIEW-TABLE (pager, rows, TSV); FR-TREE (tree.ts); FR-CHANGES-12…-14 (git.ts). NFR-MEM-CAP-01…-03, NFR-LIMIT-WEB-04, -33 and the table-pager/panel rows. Code and Tests columns now name lib/{files,files/cache,git,prefs,layout,keys,util,markdown,diagrams}/* and test/{files,git,prefs,layout,keys,util,markdown,diagrams}/*; line references renumbered where the file changed (file-cache.ts, sticky-scroll.ts, keys/keys.ts).
- **Checks:**
  - web: 357/357 tests. Lint has 177 warnings (was 189; limit 230). typegen, tsc and build all pass.
  - pytest: 462 passed. check-ruff is within its baseline. check-sizes passes with no baseline change (no baselined file moved; app-shell and code-editor kept their line counts). check-test-imports: 197 files, no `@/` imports.
  - desktop: 27/27 tests, typecheck passes.
- **Baseline** (`PHASES="bundle open code"`, ports 8850+; a8e17bc vs c8d4d01, summarize TOL 0.15): no `REGRESSION?` in 183 rows.
  - Static JS: +131 B (+0.00%); first-load JS −21 B decoded; 167 files before and after, 22 first-load scripts.
  - open/code: single-run swings of ±10–36% on warm/back opens go both ways (README.md warm text −17% but settled +32%; names.py cold text −24%) and none is flagged; code.big5000 first paint 69 ms both runs. These are run-to-run noise (one run each, other work on the machine), not a change from this track: it only moves modules, and the static bundle changed by only 131 B.
- **Left for X1:** docs/development.md:240-275 still names src/lib/{docx-hast,git,panel-size}.ts and the flat test files (panel-size, table-pager, virtual-rows, tsv, render-cache, file-cache-core, app-keys).

**W2 review fixes.**
- NFR line references left stale by track (a) now point at the constants again: NFR-LIMIT-SRV-17, -DOCX-01, -HID-05, -WEB-17, -19, -20, -22, -28, -DUP-01, -02, -03, -05, -09 and NFR-SEC-09. Also renumbered rows whose file moved by an import line: NFR-LIMIT-WEB-12 (find-controller.tsx:16), NFR-A11Y-04 (editor-pane.tsx:659), FR-EDITOR-11 (find-controller.tsx:101-151), FR-DESK-NAV-02 (find-controller.tsx:123-126). Every FR/NFR `file:line` ref was then compared with the same row at f201ecf (old text at old lines = new text at new lines). The only differences left are whole-file ranges whose imports changed, and constants already moved to `constants.ts`.
- Comments naming web/src/lib/app-keys.ts now name lib/keys/app-keys.ts: desktop/src/constants/menu.ts:1 and the contract comment at desktop/src/shared/contract.ts:11 = web/src/lib/desktop/contract.ts:11 (both edited together, still byte-identical). This is done here, so X1 no longer needs to do it.

## S3

New `server/deltadeck/api/` (paths, headers, messages, constants, limits, responses, routing, models,
deps, security, activity, gates, multipart). It imports only `deltadeck.core`, never a feature.
`app.py`, `events.py`, `file_routes.py`, `git_routes.py`, `edit_routes.py`, `hiding_routes.py`,
`roots.py` and `seen.py` import from it. The route modules stay where they are (S4/S6 move them).
Shims until S6: `http_common.py` (every name it had) and `errors.py` (HttpError, NO_STORE,
error_response, no_store_json, register_error_handler). No status, message, header set, header order
or body changed (see the S3 verification below).

| Phase | What (old path:symbol) | Action (removed / merged into / shim) | Why (which of the 4 questions) | Dependents updated | FR/NFR checked |
|---|---|---|---|---|---|
| S3 | `http_common.py`: ROOTS_PREFIX, SEEN_PREFIX, HIDING_PREFIX, is_roots_path, is_seen_path, is_hiding_path, is_gated_path; `edit_routes.py`: EDIT_PREFIX, is_edit_path | moved to `api/paths.py`; the four predicates share `under(prefix, path)` | Needed (gates, SecurityMiddleware, RootSwitcher). Shorter: one prefix test instead of four copies | app, roots, seen, hiding_routes, edit_routes, api/gates, api/security | FR-SEC-02, -05, -06 |
| S3 | route literals (`"/api/config"` … `"/api/git/blame"`, `"/api/{rest:path}"`, `"/api/edit/upload"`, the `"/{rest:path}"` suffixes) | named in `api/paths.py` (API_*, EDIT_UPLOAD, REST, API_REST), values unchanged; `web/src/lib/api/routes.ts` now names `api/paths.py` | Plan §4.1; `/api/config`, `/api/events`, `/api/{rest:path}` and the upload path were each spelled in two modules | app, roots, events, file_routes, git_routes, edit_routes, hiding_routes, seen, api/activity | FR-API-01…05, FR-LIVE-01 |
| S3 | `http_common.py`: ALLOWED_HOSTS; `edit_routes.py`: DEV_UI_PORT, MAX_UPLOAD_FILES, EDIT_METHODS, MUTATING; `app.py`: ALLOWED_METHODS; `max_fields=20` | moved to `api/constants.py` (MUTATING → MUTATING_METHODS, ALLOWED_METHODS → READ_METHODS, the 20 → MAX_UPLOAD_FIELDS); method sets are tuples now, in Allow-header order | roots imported DEV_UI_PORT from edit_routes (wrong direction). READ_METHODS also spells `Allow: GET, HEAD` and the GET/HEAD route lists | app, roots, api/gates, api/security, edit_routes | FR-SEC-01, -02, NFR-LIMIT-SRV-19 |
| S3 | `app.py`: CSP and the three copies of the CSP/Referrer-Policy/nosniff header tuples in SecurityMiddleware; `file_routes.py`: SVG_CSP, PDF_CSP | merged into `api/constants.py` (CSP, SVG_CSP, PDF_CSP, SECURITY_HEADERS) | Duplicates; same values and order | api/security, file_routes, tests/api/test_security_and_api.py (imports CSP from api.constants) | FR-SEC-01, -12, NFR-SEC-04, -05 |
| S3 | `app.py`: SecurityMiddleware, ActivityMiddleware | moved to `api/security.py`, `api/activity.py` | Plan §2.1; roots imported SecurityMiddleware from app | app, roots | FR-SEC-01…03, FR-LIVE-05, NFR-SEC-02…04 |
| S3 | `http_common.py`: host_only, forwarded_hosts_ok, same_site_request | moved to `api/security.py` (the two Sec-Fetch-Site values named SAME_SITE_VALUES); new `loopback_origins(port)` replaces the Origin-set comprehension in `app.create_app` and `RootSwitcher.__init__` | Duplicate comprehension | app, roots, file_routes, hiding_routes, api/deps | FR-SEC-03, -04, NFR-SEC-02, -07 |
| S3 | `http_common.send_json`; SecurityMiddleware's two inline `http.response.start` replies (405, 400) | merged into `api/responses.py` (`send_body` writes content-type + content-length + the given headers; `send_json` adds Cache-Control no-store as before) | Same header prefix three times. SecurityMiddleware keeps its compact body (`json.dumps(…, separators=(",", ":"))`, byte-identical) and no Cache-Control (R4) | api/gates, api/security | FR-SEC-01, -02, -03 |
| S3 | `errors.py`: NO_STORE, error_response, register_error_handler, no_store_json | moved to `api/headers.py` (NO_STORE) and `api/responses.py`; `errors.py` is a shim | Plan §2.1 | app, roots, seen, hiding_routes, git_routes, file_routes, edit_routes | FR-API-06 |
| S3 | ~20 inline `JSONResponse({"detail": …}, status_code=…)` in app.py, file_routes.py, git_routes.py | merged into `api/responses.detail(status, msg, *, headers=None, **fields)` (`size` goes in `fields`, after `detail` as before) | Duplicates. `detail` adds no header unless asked (R4): /api/pdf's HEAD keeps only `Allow: GET`, git errors keep no-store, the rest none | those modules | FR-API-04, -05, FR-READ-04…12, FR-GIT-06 |
| S3 | `{"Cache-Control": "no-store"}` (6 literals), `"no-cache"` (mount_ui, /api/raw), the SSE header dict, the three `X-History-*` names | named in `api/headers.py` (NO_STORE, NO_CACHE, SSE_HEADERS, HISTORY_*); dict order kept where they are spread | Duplicates; client-read header names in one place | app, file_routes, git_routes, edit_routes, events | FR-READ-05, -12, FR-EDIT-08, FR-LIVE-01 |
| S3 | local `get()` in `mount_ui`, `create_app`, `register_file_routes`, `register_git_routes`, `register_edit_routes`; `app.api_route(…, methods=["GET", "HEAD"])` in roots, hiding_routes, seen | merged into `api/routing.read_route(app, path)` (create_app, file_routes and edit_routes keep a one-line `get` over it) | Five copies of the same two lines | those modules | FR-API-*, FR-GIT-06 |
| S3 | `git_routes.py`: `guarded()` + the `isinstance(repo, JSONResponse)` check in each route; the `same_site` parameter of `register_git_routes` | `repo_for()` raises HttpError 403/404, answered by the app's handler (same body, no headers, as before); new `api/deps.require_same_site(request, refusal)`; `register_git_routes(app, repo_of)` | Shorter. The only caller passed `same_site_request` | app | FR-GIT-06, FR-SEC-04, NFR-SEC-07 |
| S3 | `file_routes.py` /api/pdf cross-site check | uses `require_same_site` | Same 403 body, no headers | — | FR-READ-12, NFR-SEC-07 |
| S3 | `hiding_routes.py`: the same-site check + ctx() in hiding_get, hiding_items, hiding_count | merged into `read_ctx(request, root)` | Three copies; order kept (cross-site first, then the folder checks) | — | FR-HIDE-10…12, FR-SEC-04 |
| S3 | `edit_routes.EditGate`, `roots.RootGate` | merged into `api/gates.py`: `TokenGate` (caller_refusal: token, Sec-Fetch-Site, Origin; refuse: 405 adds Allow) + `collect_headers`, `content_length_refusal`, `content_type_of`; EditGate and RootGate subclasses keep their own header, messages, methods, pre-checks (disabled / GET-HEAD pass / POST only / --lock-root) and body handling (streamed limit / buffer and replay). RootGate takes `json_max` and `seen_max` so api imports no feature | The checks were line-for-line copies (R6). Exact messages and statuses kept: 182 requests before/after identical | app, roots | FR-SEC-05, -06, FR-EDIT-01, FR-HIDE-15, FR-SEEN-11, NFR-SEC-06, NFR-LIMIT-SRV-29 |
| S3 | `edit_routes._UploadTooLarge`, `_LimitedMultiPart` | moved to `api/multipart.py` as UploadTooLarge, LimitedMultiPart | Plan §2.1 | edit_routes | FR-EDIT-10, NFR-LIMIT-SRV-18, -19 |
| S3 | `app.py`: `edit_max_bytes * 6 + 64 * KB`, `upload_max_bytes * MAX_UPLOAD_FILES + 1 * MB`; `seen.py`: `SNAPSHOT_MAX_CHARS * 6 + 4 * MB` | `api/limits.py` (JSON_ESCAPE_FACTOR, EDIT_JSON_HEADROOM, UPLOAD_HEADROOM, SEEN_JSON_HEADROOM, json_budget, upload_budget) | The ×6 escape factor twice, magic headrooms named; same numbers (SEEN_JSON_MAX 16 MB) | app, seen | NFR-LIMIT-SRV-17, -20, -30 |
| S3 | `seen.CLIENT_ID_MAX`, `hiding_routes.CLIENT_ID_MAX`; `seen._Body`, the root/client fields of `HidingUpdate`, `roots._Body`, `edit_routes._Body`, `seen.MarkEntry`'s config | merged into `api/limits.CLIENT_ID_MAX` and `api/models.py` (LenientBody: extra ignored; ClientBody: + root, client). HidingUpdate keeps `extra="forbid"`, edit bodies keep `populate_by_name` (pydantic merges the configs) | Duplicates; same field order, so the same 422 lists | seen, hiding_routes, roots, edit_routes | FR-SEEN-*, FR-HIDE-13, NFR-LIMIT-SRV-33 |
| S3 | repeated details: "Not Found" (4), "no folder selected" (3), "Method Not Allowed" (4), "request body too large" (6), "invalid content-length" (2), "cross-site requests are refused" (4); the gate messages | named in `api/messages.py` | Duplicates; text unchanged | app, roots, seen, hiding_routes, file_routes, api/* | FR-API-04, -13, FR-SEC-05, -06 |
| S3 | `app.py` /api/search `limit: int = 50` | `search.MAX_FILES` (50, the cap `SearchIndex.search` clamps to) | Plan §4.1 | — | FR-SEARCH-01 |
| S3 | `app.py` re-exports "for older imports" (ALLOWED_HOSTS, the prefixes, is_*_path, forwarded_hosts_ok, same_site_request) and of PDF_CSP, SVG_CSP, CSP | removed | Not needed: no importer in server, tests, desktop or scripts (grep); the one test import of CSP now names api.constants | tests/api/test_security_and_api.py | FR-SEC-12 |
| S3 | `http_common.py`, `errors.py` | shims (one re-export line per source module), removed in S6 | Nothing in `server/` imports them any more; kept per plan Q1 | — | — |
| S3 | kept as is | — | The hiding/seen control-app replies stay returned no-store responses: the control app has no HttpError handler, and adding one would turn a stray HttpError there from 500 into its status. The same-site check is a call, not `Depends`: a dependency runs before query validation, so a cross-site request with a bad query would get 403 instead of 422. The no-folder catch-all keeps its literal method list (not EDIT_METHODS: same values, different meaning). ROOTS_JSON_MAX stays in roots.py | — | R4, R6 |
| S3 | `api/security.SecurityMiddleware` header append | plain loop instead of a generator | Nicer one-liner cost ~0.5 µs per response (interleaved microbenchmark: 3.4 µs old, 4.0 µs generator, 3.4 µs loop) | — | NFR-PERF (per-request overhead) |

### S3 verification (§8, §8.2)

- **Checks:** pytest 462 passed (462 collected); check-ruff within the baseline (edit_routes PLR2004
  and roots I001/PLR2004 entries dropped); check-sizes with the baseline shrunk (roots.py 382 → 304,
  seen.py 421 → 420; every `api/` module is under 250 lines, gates.py the largest at 223);
  check-test-imports ok; web test (357), lint (177 warnings), typegen, tsc, build; desktop test (27)
  and typecheck; site lint and build. Each `api` module imports on its own; `api` imports only
  `deltadeck.core` (grep). The intermediate commit (app side switched, gates not yet merged) was
  tested on its own: api, roots, seen, edit, git tests and hiding/test_gate.py, 151 passed.
- **Parity (R4, R6):** a TestClient script sent 182 requests to the RootSwitcher (editing on, read-only,
  `--lock-root`, no folder) on the old and the new sources: every gate refusal (token, cross-site,
  Origin, content type, Content-Length over the limit or not a number, streamed and buffered body
  limits, 405 with Allow, `--lock-root`, editing disabled), the SecurityMiddleware 405 and forwarded-host
  400, the TrustedHost 400, the control-app 404/409/422 answers, git/PDF/hiding cross-site refusals,
  /api/raw CSPs, /api/pdf HEAD, JSON errors with `size`, and normal answers. Status, every header
  (in order) and body were identical apart from file mtimes.
- **FR/NFR:** FR-API-*, FR-SEC-*, FR-EDIT-01, -08, -10, FR-HIDE-10…15, FR-SEEN-11, FR-GIT-06,
  FR-READ-05, -12, FR-LIVE-01, -05; NFR-SEC-01…08, -16; NFR-LIMIT-SRV-* pass through their tests and
  the parity run. Code columns updated for FR-API-04, -06, FR-SEC-01…06, -12, FR-EDIT-01, -10,
  FR-HIDE-10, -15, FR-SEEN-11, FR-GIT-06, FR-READ-05, FR-LIVE-01, -05, NFR-SEC-02…07,
  NFR-LIMIT-SRV-19, -20, -29, -30, -33.
- **Perf (`SKIP_BUILD=1 PHASES='start lat'`, ports 8900+):** three before/after pairs, the "before"
  runs from an export of the base commit on `PYTHONPATH`. The machine was loaded by other benchmarks
  (load average 11 to 42), and untouched routes (csv, xlsx) moved by ±40% between runs. Pair 1
  (load 40+): after slower on every metric, untouched ones too. Pair 2: mixed; `lat.tree-big` +67%
  flagged while `search-big` was −47% and git-status −51%. Pair 3 (load 11 to 20): after faster on
  every start and latency metric (−26% to −67%). The only per-request code that changed on every
  route is SecurityMiddleware; an interleaved microbenchmark of the old and new middleware
  (30 × 20,000 requests each) gave 3.40 vs 3.41 µs median, after the generator fix above. Verdict:
  noise, no regression.
- **V-pkg self-check:** the wheel (`uv build --wheel`) has `deltadeck/api/*` and `ui/index.html`.
  Installed in a fresh venv: `--self-check` passes, and a server started from the wheel serves the UI
  (`/` 200, DeltaDeck title), `/api/config`, the 405 with the security headers and the EditGate 403;
  the data dir goes to XDG.

## X1

Site page split, docs and comment paths after S1/W1/W2/D1/S2, shared ESLint base. No `server/deltadeck`,
`web/src` or `desktop/src` change. The exported `site/out/index.html` is identical outside the inline RSC
payload (which now carries the nav links' React keys); page text and markup compare equal. `eslint
--print-config` for sample files (site page and lib, web app, constants, ui and test files) and the
linted file set with per-file warning counts are unchanged in both packages.

| Phase | What (old path:symbol) | Action (removed / merged into / shim) | Why (which of the 4 questions) | Dependents updated | FR/NFR checked |
|---|---|---|---|---|---|
| X1 | `site/src/app/page.tsx`: Header, Hero, HowItWorks, Features, Install, Faq, Footer | moved to `site/src/components/sections/{header,hero,how-it-works,features,install,faq,footer}.tsx`; `page.tsx` keeps `Home()` and `dynamic` | Needed (the page). Shorter: 465 lines became a 29-line composition | size baseline entry removed; `site/README.md` layout | FR-DIST-SITE-01 |
| X1 | `site/src/app/page.tsx`: PROMPT, STEPS, FEATURES, FAQ | moved to `site/src/content/{prompt.ts,steps.tsx,features.ts,faq.ts}` | Copy as data, apart from markup. STEPS is `.tsx`: its bodies hold `<Kbd>` and `<strong>` | the section components | FR-DIST-SITE-01 |
| X1 | `site/src/app/page.tsx`: Kbd, Section | moved to `site/src/components/layout/{kbd,section}.tsx` | Shared by the sections and the steps content | sections, `content/steps.tsx` | FR-DIST-SITE-01 |
| X1 | `site/src/app/page.tsx` Header: four hand-written nav anchors | merged into `content/nav.ts:NAV_LINKS` mapped in `header.tsx` (`NAV_LINK_CLASS`, `NAV_LINK_DESKTOP_CLASS`) | DRY: the anchors differed only in href, label and `hidden … sm:block`. Same DOM and classes | — | FR-DIST-SITE-01 |
| X1 | `web/eslint.config.mjs`, `site/eslint.config.mjs`: the `no-unused-vars` `_` override and the next ignores (`globalIgnores`) | merged into the root `eslint.base.mjs` (plain objects, no imports; `{ ignores }` is what `globalIgnores` returns) | Byte-identical duplicates. A root file cannot import the packages' plugins, so the presets stay per package. Desktop has no ESLint | both configs; `docs/development.md` Checks | CI lint jobs (web, site) |
| X1 | `docs/development.md`: web unit test paths (`src/lib/{diff,change-rules,whats-new,rehype-change-marks,docx-hast,seen-store,git,search-coverage,line-marks,panel-size}.ts`, flat `test/*.test.ts` names, the `line-marks` / `outline-css` flaky-test names) | re-pointed at the W1/W2 feature folders | Left for X1 by W2 (every "Left for X1" note above) | — | docs links |
| X1 | `docs/desktop.md` Checks: "`npm test` (bridge request refusals)" | describes the D1 test folders | Stale after D1 added security, storage, server, page-event, contract and fuse tests | — | FR-DESK-* (docs) |
| X1 | `docs/requirements/functional.md` FR-PRINT-02, -03 Tests: `bridge.test.js`, `pdf.test.js` | `bridge/http.test.js`, `bridge/within.test.js` | Files moved in D1 | — | FR-PRINT-02, -03 |
| X1 | `docs/install.md`: link `../README.md#get-it` | `../README.md#from-source` | Broken anchor (the README has no "Get it" section) | — | docs links |

Checked and left: `web/src/lib/highlight/index.ts` names "the old lib/shiki.ts" on purpose (history, not a
path to follow). Every other grep hit for a moved file's old path outside this log is an import of a folder
that kept the name (`@/lib/api`, `@/lib/diff`, `@/lib/find/targets`) or a new path. All relative links in
README, `docs/*.md`, `docs/requirements/*.md`, `site/README.md` and `web/README.md` resolve (anchors included);
the three remaining "links" are examples inside code spans.

## S4A

`readers.py`, `docx.py` and `pdf.py` became the `readers/`, `docx/` and `pdf/` packages (leaf modules:
they import only `core`, `config` and each other). A package cannot sit next to a module of the same
name, so there are no shim files: each package's `__init__` re-exports the names other modules and
tests import (`from .readers import CONTENT_MAX`, `from .docx import DocxError`, `from .pdf import
PdfJob` keep working in `search.py`, `git.py`, `seen.py` and `desktop.py`, which S4b–S4d move in
parallel). `file_routes.py`, `app.py` and `cli.py` import from the submodules. Every monkeypatch now
names the module that reads the value. A patch on a package attribute either raises (a name the
`__init__` does not re-export) or silently does nothing (a re-exported copy such as `docx.DOCX_MAX`,
`readers.CONTENT_MAX` or `pdf.NAV_TIMEOUT_MS`), so none is left there. No string,
status, header, key or value changed.

| Phase | What (old path:symbol) | Action (removed / merged into / shim) | Why (which of the 4 questions) | Dependents updated | FR/NFR checked |
|---|---|---|---|---|---|
| S4A | `readers.py`: CONTENT_MAX … LINE_WINDOW, _BLOCK, _utf8_forward, _utf8_back, count_newlines, offset_of_line, read_segment, _gaps, read_content, text_chunks | moved to `readers/text.py` | Needed (/api/content, /api/text, seen's digest, git, docx's MARKDOWN_MAX). Plan §2.1 | file_routes | FR-READ-03, -04, NFR-LIMIT-SRV-01…05 |
| S4A | `readers.py`: TABLE_MAX_CELLS … TABLE_MAX_CHARS, CSV_INDEX_FILES, PAGE_OFFSET_MAX, `_clip`, `_TableBudget` | moved to `readers/table.py`; `_clip` → `clip_row`, `_TableBudget` → `TableBudget` (used by two modules now, §1.2) | Shared by the CSV and XLSX previews | delimited, xlsx, file_routes (PAGE_OFFSET_MAX) | FR-READ-06, -07, NFR-LIMIT-SRV-08…11, -16 |
| S4A | `readers.py`: CSV_MAX_ROWS, CSV_COUNT_MAX, CSV_CHECKPOINT, CSV_CHECKPOINTS_MAX, the `csv.field_size_limit` call, _CsvIndex, _csv_index, _csv_index_for, _csv_lines, _ESCAPED, _unescape, read_csv | moved to `readers/delimited.py` (owns the CSV index cache, R3) | Plan §2.1 | file_routes | FR-READ-06, NFR-LIMIT-SRV-06, -12, -13, NFR-MEM-CAP-06 |
| S4A | `readers.py`: XLSX_MAX_ROWS, _cell, _xlsx_counts, read_xlsx | moved to `readers/xlsx.py` | Plan §2.1 | file_routes | FR-READ-07, NFR-LIMIT-SRV-07 |
| S4A | `readers._csv_lock` (held by both the CSV index and the XLSX counts) | `readers/table.cache_lock`, still one lock for both caches | R3: one singleton, not one per module | delimited, xlsx | FR-READ-06, -07 |
| S4A | the two "store, move to end, pop the oldest past CSV_INDEX_FILES" loops in `_csv_index_for` and `read_xlsx` | merged into `readers/table.remember(cache, key, value)` | Duplicate. Re-assigning an existing key keeps its place before `move_to_end`, so the order and eviction are the same | delimited, xlsx | NFR-MEM-CAP-06 |
| S4A | `readers.py`: `0xC0`/`0x80` in the UTF-8 walkers; `if e < s: e = s`; `f.read(64 * KB)`; `delimiters=",;\t\|"` | `_UTF8_CONT_MASK`, `_UTF8_CONT`; `e = max(…, s)`; `CSV_SNIFF_BYTES`; `CSV_DELIMITERS` | Magic values (the two PLR2004 and the PLR1730 baseline entries go) | — | FR-READ-04, -06 |
| S4A | `docx.py` DOCX_MAX … CACHE_BYTES, IMAGE_TYPES, OLE_MAGIC | moved to `docx/limits.py`; package, convert and cache read them as `limits.NAME` at call time | One patch target per limit (the 18 `docxmod.*` constant patches and `"deltadeck.file_routes.DOCX_MAX"` now name `docx.limits`) | file_routes (reads `docx_limits.DOCX_MAX` when it runs), tests | NFR-LIMIT-DOCX-01…10, NFR-REL-12, NFR-MEM-CAP-05 |
| S4A | `docx.py` DocxError, DocxResult | moved to `docx/result.py` (new; the plan had them in convert.py) | package raises DocxError and convert imports package: in convert.py they would make an import cycle. `64 * len(blocks)` → `BLOCK_ENTRY_BYTES` | package, convert, cache, `__init__` | FR-READ-08…11 |
| S4A | `docx.py` _DECL, _looks_like_xml, _xml_declares_entities, check_package, `_open` | moved to `docx/package.py`; `_open` → `open_package` (convert calls it); 4096, `1 * MB`, 32, 64, `0x1` named (`_HEAD_BYTES`, `_SCAN_CHUNK`, `_SCAN_OVERLAP`, `_UTF16_PROBE`, `_ENCRYPTED_FLAG`), `data[:8]` → `data[:len(OLE_MAGIC)]` | Plan §2.1; magic values | convert | FR-READ-09, NFR-SEC-18, NFR-LIMIT-DOCX-02, -03, -06, -07 |
| S4A | `docx.py` BLOCK_TAGS … _CTRL, safe_href, Node, _clean_attrs, _Sanitizer, sanitize, `_text_of`, to_html, `_markup_len` | moved to `docx/sanitize.py`; `_text_of` → `text_of`, `_markup_len` → `markup_len` (cross-module, §1.2); `16` → `_TAG_BYTES`; `Node.__slots__` sorted (RUF023; slot order changes nothing observable) | Plan §2.1 | markdown, convert | FR-READ-09, NFR-SEC-18 |
| S4A | `docx.py` _NOTE_ID … `_block` | moved to `docx/markdown.py`; `_block` → `block_markdown`, `_is_note_list` → `is_note_list`; the colspan/rowspan cap 100 → `SPAN_MAX` | Plan §2.1 | convert; tests/documents/test_docx_markdown.py (`docx_markdown._table`) | FR-READ-10 |
| S4A | `docx._table`'s inner `skip_covered()` closure over the loop's `row` | module-level `_skip_covered(row, pending)` | B023 (closure over a loop variable; it was only called inside the iteration, so behaviour is the same) | — | FR-READ-10 (rowspan tests) |
| S4A | `docx.py` _Images, _convert_image, STYLE_MAP, _UNRECOGNISED_STYLE, convert_docx | moved to `docx/convert.py`; the two deliberate `except Exception` get `# noqa: BLE001` with the reason | Plan §2.1 | cache, cli (`docx.convert.convert_docx`) | FR-READ-09, NFR-LIMIT-DOCX-08…10 |
| S4A | `docx.py` _cache … convert_blob_cached | moved to `docx/cache.py` (the cache and both locks exist once, R3) | Plan §2.1 | file_routes; tests patch `docx.cache.convert_docx` and read `_cache`, `_convert_lock`, `_html_waiting` there | FR-READ-11, NFR-REL-12 |
| S4A | `pdf.py` CHROME_ARGS, PROFILE_PREFIX, STALE_PROFILE_S, _pid_alive, _profile_in_use, sweep_stale_profiles, find_chrome | moved to `pdf/chrome.py`; the implicitly joined `--disable-features` string parenthesized (ISC004, same value); `"SingletonLock"` → `_SINGLETON_LOCK` | Plan §2.1 | renderer | FR-READ-13, FR-CLI-04, NFR-LIMIT-PDF-04, NFR-SEC-16 |
| S4A | `pdf.py` same_origin, make_route_guard, make_ws_guard, `log` | moved to `pdf/guards.py`; `url[:200]` (2) → `URL_LOG_MAX`, close code 1008 → `WS_POLICY_VIOLATION`; logger name `LOG_NAME` ("deltadeck.pdf", unchanged) shared with renderer | Plan §2.1 | renderer | FR-READ-13, NFR-SEC-16 |
| S4A | `pdf.py` PAPERS, ORIENTATIONS, MARGINS_MM, MARGINS, PdfError, PdfJob, print_url, TITLE_SPAN, pdf_templates | moved to `pdf/job.py` | Plan §2.1 | file_routes (`pdf.job`), renderer; desktop.py via `pdf/__init__` | FR-READ-12, NFR-LIMIT-PDF-03, NFR-LIMIT-DUP-06, -07 |
| S4A | `pdf._templates` ("backwards-compatible name" for pdf_templates) | removed | Not needed: no importer in server, tests, desktop, web or scripts (grep) | — | FR-READ-13 |
| S4A | `pdf.py` READY_TIMEOUT_MS, NAV_TIMEOUT_MS, IDLE_CLOSE_S, PdfRenderer | moved to `pdf/renderer.py`; the two `str(e).splitlines()[0][:300] if str(e) else ""` → `_first_line(e)`; `maxlen=200`, the viewport, `0.5`, `polling=100`, `300`, `!= 200` → BLOCKED_KEEP, VIEWPORT, IDLE_CHECK_MIN_S, READY_POLL_MS, ERROR_DETAIL_MAX, `HTTPStatus.OK`; the idle-restart `except Exception` gets `# noqa: BLE001` | Duplicate expression; magic values (the PLR2004/ISC004/BLE001 baseline entries go). Names follow the desktop bridge's copies (READY_POLL_MS, ERROR_DETAIL_MAX, PDF_RENDER_WINDOW_SIZE) | app (`pdf.renderer`) | FR-READ-13, NFR-LIMIT-PDF-01, -02, FR-DESK-PDF-04, -07 (server twins) |
| S4A | `readers/__init__`, `docx/__init__`, `pdf/__init__` re-exports | kept (not shim files: module and package cannot share a name), only the names something still imports from the package: `readers` CONTENT_MAX, read_content (git, seen); `docx` the cached/uncached converters, DOCX_MAX, DocxError, sanitize helpers (git, search, seen, tests); `pdf` what desktop and the PDF tests import | Needed while search, git, seen and desktop import the old names; S6 trims them to what is still imported | — | — |
| S4A | re-exports nobody imports from the package: `readers` read_csv, read_xlsx, text_chunks, PAGE_OFFSET_MAX; `docx` DocxResult; `pdf` CHROME_ARGS, PAPERS, ORIENTATIONS | removed (review) | Not needed: file_routes and the tests import these from the submodules (grep over server, scripts, desktop); nothing breaks | — | — |
| S4A | tests: 7 `readers.*` patches, 3 `readers.TABLE_*` reads, 2 `readers._csv_index` reads; 18 `docxmod.*` constant patches, `docxmod.convert_docx` patch, the `"deltadeck.file_routes.DOCX_MAX"` string; `docxmod._cache/_convert_lock/_html_waiting/cache_clear/convert_blob_cached/_table/OLE_MAGIC` | retargeted to `readers.delimited` / `readers.table` / `readers.xlsx`, `docx.limits`, `docx.cache`, `docx.markdown` | R1. `test_api_docx_size_limit` now also asserts the 413 body's `size` (only the route adds it), so the file_routes patch cannot pass through the cache's own 413; checked by pointing the route at a literal copy (test fails) | tests/documents/*, tests/api/test_security_and_api.py | R1 |
| S4A | comments naming `pdf.py` / `readers.py`: `web/src/components/print-document.tsx`, `desktop/src/constants/pdf.ts`, `constants/http.ts`, `bridge/pdf-render.ts`, `web/src/lib/layout/table-pager.ts` | re-pointed at `pdf/job.py`, `pdf/renderer.py`, `pdf/guards.py`, `readers/table.py` | Stale paths | — | NFR-LIMIT-DUP-06 |

Left for later: `scripts/bench/harness/plan-repo.json` (`rapid`) and `driver.mjs` (leak list) still open
`server/deltadeck/readers.py`, and NFR-PERF-OPEN-07 is labelled with it. Those lines also name `store.py`,
`git.py`, `seen.py`, `search.py` and `paths.py`, which S4b–S5 move, so they are re-pointed once after the
S4 merges instead of in four conflicting edits. `DOCX_FORMATS` (plan §4.1) is not added: the only use is
the `/api/docx` format check in `file_routes.py`, which moves in S6.

## S4B

`search.py` (1280 lines) became the `search/` package and `names.py` moved to `fs/names.py`. The package
keeps its name, so `search/__init__.py` is the compatibility barrel and `app.py`, `roots.py` and
`cli.self_check` import unchanged.

| Phase | What (old path:symbol) | Action (removed / merged into / shim) | Why (which of the 4 questions) | Dependents updated | FR/NFR checked |
|---|---|---|---|---|---|
| S4B | `names.py` (whole module) | moved to `fs/names.py`; no shim | Plan §2.1. Every importer switched (app.py import line, search, tests/search/test_complete.py), so a shim would have no user | app, search, test_complete | FR-SEARCH-11, NFR-LIMIT-SRCH-06 |
| S4B | `names.py`: the two literal `2`s in `extract`, `KEYWORDS = frozenset("""…""".split())` | `NAME_MIN = 2`, `MIN_USES = 2`; the keyword text is `_KEYWORDS_TEXT` | Named constants (PLR2004, SIM905); same values. The file's ruff baseline entry is gone | — | FR-SEARCH-11 |
| S4B | `search.py` module constants (INDEXED_KINDS … CONTENTLESS_DELETE, TEMP_PREFIX, TEMP_SWEEP_AGE) | moved to `search/constants.py` | Plan §4.1: one place per feature | the package modules | NFR-LIMIT-SRCH-*, NFR-MEM-CAP-07, NFR-COMPAT-08 |
| S4B | `search.log = logging.getLogger("deltadeck.search")` | one `logging.getLogger(__package__)` per module that logs (db, maintenance, builder, querying) | Same logger name, no repeated string. An imported `log` hides the logger from ruff, which then flags the two `except Exception` + `log.exception` handlers (BLE001) | — | NFR-REL-08 |
| S4B | `_MARKS`, `_HAS_MARK`, `_fold_tables`, `fold_diacritics`, `_loose`, `_needle_pattern` | moved to `search/fold.py` (HAS_MARK, loose, needle_pattern lose the underscore: query.py uses them) | Plan §2.1 | query | FR-SEARCH-04 |
| S4B | `build_match_query`, `needles_for`, `_types_filter`, `_folder_ok`, `merge_ranges`, `match_lines` | moved to `search/query.py` (types_filter, folder_ok public: querying.py uses them) | Plan §2.1 | querying | FR-SEARCH-03, -04 |
| S4B | `selection_key`, `plan_selection`, `_plan`, `indexable` | moved to `search/selection.py` (`_plan` → `plan`) | Plan §2.1 | maintenance, builder | FR-SEARCH-05, -06 |
| S4B | `index_file`, `_DB_SUFFIXES`, `_unlink_db`, `_try_lock`, `prune_indexes`, `sweep_temp` | moved to `search/storage.py` (DB_SUFFIXES, unlink_db, try_lock public) | Plan §2.1 | db, schema, test_storage | FR-API-16, FR-SEARCH-07, NFR-SEC-15 |
| S4B | `_pack`, `_unpack`; the static methods `SearchIndex._insert_names`, `SearchIndex._delete_names` | moved to `search/words.py` as pack, unpack, insert_names, delete_names (plain functions: they never used `self`); the varint `0x7F` / `0x80` named `_LOW7`, `_MORE` | Not in the plan tree; added so maintenance.py stays under 250 lines and the names tables have one home | maintenance, test_complete | FR-SEARCH-07, -10 |
| S4B | `SearchIndex._connect` (80 lines) | split: `search/schema.py` prepare_file (lstat / create 0600 / drop stale journals), configure (pragmas), info_for, create, load (the table probes and `info` check), totals; `_connect` in db.py keeps the order and error mapping (open_db outside the try, DatabaseError → Stale only for a non-fresh file) | Plan §1.6 offender. `_Stale` → `schema.Stale` | db | FR-SEARCH-07, -09, NFR-SEC-15, NFR-LIMIT-SRCH-14, -15 |
| S4B | the FTS `CREATE VIRTUAL TABLE docs …` in `_connect` and in `_rebuild_tombstoned`; `SELECT count(*), coalesce(sum(size), 0) FROM files` in `_connect` and `_write_failed` | merged into `schema.docs_table(delete_mode)` (`schema.clear` uses `docs_table(False)`, the same string as before) and `schema.totals` | Duplicates | db, maintenance | FR-SEARCH-09, NFR-COMPAT-08 |
| S4B | `class SearchIndex` (875 lines) | `search/index.py` SearchIndex (`__init__`, the state) composed from `IndexDb` (db.py: open, connect, close, reset, transactions, `_write_failed`), `IndexMaintenance` (maintenance.py: read, upsert, remove, failures, tombstones, `apply_change`, `_broken`), `IndexBuilder` (builder.py: build, sync, re-plan, `_check`, stop, status), `IndexQueries` (querying.py: search, `_hit`, `_snippet_text`, complete; `_NO_TIME`) | Plan §2.1 (db / maintenance / builder / querying / index); each file under 250 lines. Method bodies unchanged apart from the renamed helpers | — | FR-SEARCH-01…10, FR-HIDE-17 |
| S4B | `querying._snippet_text`: `err.status == 503` | `err.status == HTTPStatus.SERVICE_UNAVAILABLE` | Named (PLR2004); IntEnum, same comparison | — | FR-SEARCH-04, NFR-LIMIT-SRCH-09 |
| S4B | `deltadeck.search` namespace | `__init__` re-exports CONTENTLESS_DELETE, MAX_COMPLETE, MAX_FILES, TOKENIZE, SearchIndex, index_file, match_lines, needles_for, plan_selection, prune_indexes, selection_key | What app, roots, cli and the tests import. `root_key` (only there because search.py imported it) is no longer re-exported: test_storage imports it from `fs.pathnames`. The plan's `INDEX_DIR` has no definition in search (the dir name is `core.layout.SEARCH_DIR`), so it is not exported | test_storage | FR-CLI-07 (self-check import) |
| S4B | 8 monkeypatch targets: `searchmod.TOMBSTONE_REBUILD_MIN`, `.TOMBSTONE_REBUILD_BYTES`, `.RETRY_INTERVAL` (test_index_live), `.SNIPPET_BUDGET` (test_query), `.REPLAN_INTERVAL` (test_selection), `.COMPLETE_SCAN` (test_complete), `searchmod.fcntl.flock` (test_storage), `namesmod.MAX_PER_FILE` (test_complete); plus the direct uses `searchmod.sweep_temp`, `._try_lock`, `._pack`, `._unpack`, `.CONTENTLESS_DELETE` | retargeted to the module that reads the name: `search.maintenance`, `search.querying`, `search.builder`, `search.storage` (fcntl), `fs.names`; `storage.sweep_temp`, `storage.try_lock`, `words.pack/unpack`, `deltadeck.search.CONTENTLESS_DELETE` | R1. Each patched name is read in exactly one module (grep). Mutation check: pointing the 8 patches at `search.constants` instead fails 7 tests; the REPLAN_INTERVAL one passes either way (it only shortens that test's wait), as it would have before | tests/search/* | the rows above |
| S4B | `scripts/bench/harness/plan-repo.json`, `driver.mjs`: `server/deltadeck/names.py`, `server/deltadeck/search.py` | `server/deltadeck/fs/names.py` (same text and needle; open metrics are keyed by basename, so NFR-PERF-OPEN-03 stays comparable) and `server/deltadeck/search/maintenance.py` (the largest module) | The files were gone. The rapid10 list and the mem navigation now open a 255-line file instead of a 1280-line one: re-baseline those at F | — | NFR-PERF-OPEN-03 |
| S4B | ruff baseline `names.py` (PLR2004 2, SIM905 1), `search.py` (PLR2004 2); size baseline `search.py` 1123 | removed (`--update`) | Files gone; the package has no findings and no file over 250 code lines | — | — |
| S4B | kept as is | — | `cli.self_check` still imports `.search.CONTENTLESS_DELETE, TOKENIZE` (the barrel). The FTS statement in self_check stays its own literal (it tests SQLite, not the schema module). `MAX_COMPLETE` stays a default argument and `COMPLETE_SCAN` a module global, as before | — | FR-CLI-07 |

### S4B verification (§8, §8.2)

- **Checks:** pytest 462 passed (462 collected before and after); check-ruff within the baseline
  (names.py and search.py entries dropped); check-sizes with the search.py entry dropped (largest new
  file maintenance.py, under the 250 code-line warning); check-test-imports ok; web test (357), lint
  (177 warnings), typegen, tsc; desktop test (27) and typecheck. The first commit (names move only) was
  checked on its own tree: search and api tests 69 passed, check-ruff and check-sizes ok.
- **Parity:** a script built an index from the same folder with the old and the new sources, in both
  delete modes (contentless_delete and tombstone), and dumped `sqlite_master` (every CREATE statement),
  `info`, the file rows, the word count, six searches (accents, a prefix, an FTS syntax error, a type
  filter), a completion and the status: byte-identical JSON for `docs/` (18 files) and `web/src` (252
  files, 4855 names).
- **FR/NFR:** FR-SEARCH-01…11, FR-API-16, FR-HIDE-17 through their tests and the parity run; FR-FIND-*
  is web-side only (the server side is /api/search, FR-SEARCH-01). NFR-LIMIT-SRCH-*, NFR-REL-08,
  NFR-COMPAT-08, NFR-SEC-15, NFR-MEM-CAP-07 point at the new modules (values unchanged); NFR-PERF-IDX-04
  file counts equal before/after in every pair (repo 854, 20k 20,001). Code columns updated for those
  rows.
- **Perf (`SKIP_BUILD=1 PHASES='start lat'`, ports 9050+):** three before/after pairs, "before" from an
  export of the base commit on `PYTHONPATH`, load average 17 to 36. `lat.*` was mixed and mostly faster
  after (search −19% to −32% in pairs 1 and 3, +1% to +30% in pair 2). `start.*.repo` flagged in every
  pair, but `cold_start_ms` clusters at ~1000 or ~2000 ms (the poll's 1 s timeout under load); the best
  "after" runs equal "before" (949 vs 947 ms). Interleaved re-measurements with a 0.2 s poll: warm start
  to /api/config 1045 vs 1054 ms median (12 each), cold repo index 4831 vs 5125 ms (8 each, minimums
  2893 vs 4305), 20k cold index 26.5 vs 28.4 s with minimums of 5.6 vs 9.4 s (noise dominates).
  In-process CPU time for a 20k build once warmed up: 6.22 / 6.12 s old vs 6.04 / 6.06 s new; 200
  searches + completions 16.0 / 15.7 vs 15.9 / 16.0 s. Import of `deltadeck.app` 0.20 to 0.21 s for
  both. Verdict: noise, no regression.
- **V-pkg self-check:** the wheel (`uv build --wheel`) has `deltadeck/search/*` (13 modules),
  `deltadeck/fs/names.py` and `ui/index.html`, and no `search.py` or `names.py`. Installed in a fresh venv:
  `deltadeck --self-check` prints `DELTADECK_SELF_CHECK ok sqlite 3.53.1 fts5 contentless_delete docx
  watchfiles`, so the CONTENTLESS_DELETE / TOKENIZE path through the barrel works.

## S4C

`server/deltadeck/git.py` (770 lines) and `git_routes.py` became the `server/deltadeck/git/` package:
`constants.py` (limits, versions, SAFE_CONFIG, key patterns, parsed field counts), `exe.py` (find_git,
version_of, base_env), `process.py` (GitError, run_git on `core.proc.run_capped`, config_env, first_line),
`repo.py` (GitRepo: sandboxed calls, path rules), `status.py` / `blob.py` / `blame.py` (GitRepo's views,
as mixins, plus the pure parsers), `link.py` (GitLink, DetectTimeout, open_repo) and `routes.py`
(register_git_routes). The longest file is 205 lines. The package `__init__.py` has the old module
docstring and no re-exports, so nothing can patch a name that no code reads. Every importer
(app.py, hidden.py, hiding.py, the tests) names a submodule. No shim is left: the old paths had no
other importers, and `deltadeck.git` is now the package. No status, message, header or JSON key changed.

| Phase | What (old path:symbol) | Action (removed / merged into / shim) | Why (which of the 4 questions) | Dependents updated | FR/NFR checked |
|---|---|---|---|---|---|
| S4c | `git.py`: GIT_MIN_VERSION … BINARY_SNIFF, SAFE_CONFIG, FILTER_KEY, PROTOCOL_KEY, REMOTE_KEY, EMPTY_TREE, OID, VERSION | moved to `git/constants.py`; the literal limits `4 * MB` (config listing) and `64 * KB` (detection) named CONFIG_OUTPUT_MAX and DETECT_OUTPUT_MAX, the `[:300]` of an error line ERROR_LINE_MAX | Plan §2.1/§4.1; same values | repo, link, process, routes, hiding (OUTPUT_MAX) | NFR-LIMIT-GIT-*, NFR-COMPAT-07 |
| S4c | `git.py`: STATUS_RANK | removed | Not needed: never read since it was added (ca43744); no web or test use | — | — |
| S4c | `git.py`: _found, _versions, _base_env, _version, _xcode_git, _candidates, find_git, version_of | moved to `git/exe.py`; `_base_env` renamed base_env (imported by repo and link) | Plan §2.1 | repo, link, tests/helpers/git.py, git tests | FR-GIT-01, NFR-SEC-17 |
| S4c | `git.py`: GitError, run_git, _first_line | moved to `git/process.py` (first_line public) | Plan §2.1; already on core.proc since S2 | repo, blob, blame, link, routes, hidden | FR-GIT-08, NFR-REL-11 |
| S4c | `GitRepo._env` and `open_repo`'s GIT_CONFIG_COUNT/KEY_n/VALUE_n loop | merged into `process.config_env(base, pairs)` | Duplicate loop; same keys in the same insertion order | repo, link | FR-GIT-07, NFR-SEC-17 |
| S4c | `git.py`: _Entry, GitRepo status methods (_pathspec … _entry_for) | moved to `git/status.py` (Entry, StatusMixin); the token loops of `_raw_status` and `_numstat` became `parse_status(out)` and `parse_numstat(out)` | Plan §2.1; parsers testable without a repo. Shorter: GitRepo is 156 lines | repo | FR-GIT-03, FR-HIDE-17 |
| S4c | `git.py`: GitRepo._head_blob, _head_docx, file; `_line_count`; three `b"\0" in data[:BINARY_SNIFF]` | moved to `git/blob.py` (BlobMixin, line_count); the sniff merged into `looks_binary(data)` | Duplicate expression (status, blob, blame) | status, blame | FR-GIT-04, NFR-LIMIT-GIT-08 |
| S4c | `git.py`: GitRepo.blame, _parse_blame | moved to `git/blame.py` (BlameMixin, parse_blame) | Plan §2.1 | repo | FR-GIT-05 |
| S4c | `git.py`: GitLink, DetectTimeout, open_repo | moved to `git/link.py` | Plan §2.1 | app | FR-GIT-01 |
| S4c | `git_routes.py`: register_git_routes | moved to `git/routes.py`; the module is deleted (app.py was its only importer) | Plan §2.1 (feature package) | app (import line) | FR-GIT-03…06 |
| S4c | ruff findings of `git.py` (FURB167 ×3, PLR2004 ×13, PLW1510 ×2, UP031) | fixed in the new files: `re.DOTALL` for `re.S`, `check=False` (the default) on the two `subprocess.run` calls, `"…{}.{}…".format(*NO_LAZY_FETCH_VERSION)` for `%` (same text, checked), `HTTPStatus` members for 404/413/503/504, named field counts (ORDINARY_FIELDS, RENAME_FIELDS, UNMERGED_FIELDS, NUMSTAT_FIELDS, LS_TREE_FIELDS, BLAME_HEADER_FIELDS, DETECT_LINES; the split limits are `N - 1`), SYMLINK_MODE | The ratchet is per file: the moved code would have been new findings. The `git.py` baseline entry is gone | ruff and size baselines shrank (`--update`) | FR-GIT-*, NFR-SEC-17 |
| S4c | `hidden.py` `from .git import GitError, GitRepo` | `from .git.repo import GitError, GitRepo` (one line, as before: hidden.py is at its size baseline; GitError is defined in git/process.py) | Keeps hidden.py's line count until S5 rewrites it | — | FR-HIDE-* (git-ignored) |
| S4c | 10 `gitmod.*` monkeypatches | retargeted to the module that reads the name: `CONTENT_MAX` → blame, blob and status (the old single namespace covered all three); `run_git` → `git.link` (detection wrapper, test_detect) and `git.repo` (status timeout, test_status); `DETECT_RETRY_S` ×3 → `git.link`; `_base_env` → `base_env` in `git.repo` and `git.link`; `version_of`, `FILTER_KEY` → `git.repo`; `GitRepo.run` → the class from `git.repo` | A patch on a module that no longer reads the name passes silently (R1). Each target was checked to be read in that module | git tests, hiding/test_hidden_gitignored.py, helpers/git.py | FR-GIT-01, -07, -08, NFR-LIMIT-GIT-02 |
| S4c | `scripts/bench/harness/plan-repo.json` rapid entry `server/deltadeck/git.py` | now `server/deltadeck/git/status.py` (review fix) | What will it break: the `open` phase clicks each rapid path in the tree, and a missing one fails the click (first run in S6's full bench) | bench `open` plan only (S4c's bench is `lat`, which does not read it) | — |

- **FR/NFR re-verified (plan §8 row S4c):** FR-GIT-01…08 and FR-HIDE-17 (Code column now names
  `git/*.py` symbols); FR-CHANGES-12, -13 (server side: /api/git/file and /api/git/status answers
  unchanged, their tests pass); NFR-LIMIT-GIT-01…08, NFR-LIMIT-DUP-11, NFR-SEC-17, NFR-REL-11,
  NFR-COMPAT-07 (same values, now in `git/constants.py`). No line numbers added.
- **Checks:** pytest 461 passed, 1 skipped (test_pdf needs Chrome and a UI build, as before); 462
  collected before and after. check-ruff within the baseline (the `git.py` entry dropped, no new
  pair); check-sizes with the `git.py` entry dropped (hidden.py kept at 339 lines); check-test-imports
  ok. Web: `npm test` 357 passed, lint 177 warnings (0 errors), `next typegen` and `tsc --noEmit`
  clean. Desktop: `npm test` 27 passed, typecheck clean.
- **V-pkg self-check:** the wheel has `deltadeck/git/{__init__,constants,exe,process,repo,status,blob,
  blame,link,routes}.py` and no `git.py` / `git_routes.py`. Installed in a fresh venv: `--self-check`
  passes, and a server started from the wheel on this worktree reports `git_enabled: true`, answers
  `/api/git/status` 200 (no-store plus the security headers) and `/api/git/blame`.
- **Perf (`SKIP_BUILD=1 PHASES=lat`, ports 9100+):** four before/after pairs, "before" from an export
  of 69532df on `PYTHONPATH` (its server log names the export's UI path). Load average 12 to 43.
  Untouched routes moved a lot between runs (csv-page1 83 → 177 ms, xlsx-sheet0 56 → 205 ms within
  pair 2). Warm git-status medians (repo / root2, ms): pair 1 3.1/2.1 → 6.2/6.9 (load rising, every
  route slower), pair 2 6.9/6.4 → 5.6/5.1, pair 3 (quietest) 3.0/3.3 → 2.5/2.8, pair 4 4.4/5.8 →
  16.2/15.2 (load 12 → 34). Warm calls are served from the 1.5 s status cache, so they run none of
  the moved code. To check the git path itself, an in-process loop timed uncached
  `GitRepo._status()`, `file()` and `blame()` on this worktree, 15 calls each, base and new taking
  turns over 5 rounds. Medians of the round medians, in ms: status 202 → 178, file 304 → 200,
  blame 206 → 179. Verdict: noise, no regression. Response bytes were the same in every pair.

## S4D

New packages `server/deltadeck/edit/` (with `edit/recovery/`), `seen/` and `desktop/`. `edit.py`,
`edit_routes.py`, `recovery.py`, `seen.py` and `desktop.py` are gone. `edit`, `seen` and `desktop` kept
their names, so each package's `__init__` is the compatibility barrel (`cli`, `roots` and the tests import
through it unchanged). No importer was left for `edit_routes` or `recovery`: `app.py` changed one import
line to `.edit.routes`, and `edit.editor` imports `.recovery` directly. So no shim was added, and S6 has
nothing to remove for this track. No route, route order, body, message, status or header changed (see
the S4D verification below).

| Phase | What (old path:symbol) | Action (removed / merged into / shim) | Why (which of the 4 questions) | Dependents updated | FR/NFR checked |
|---|---|---|---|---|---|
| S4d | `edit.py`: `_DISGUISE`, `_UNSAFE_UPLOAD`, MAX_SUFFIX, HISTORY_TEXT_MAX, VIEW_ONLY_EXT; the literals 255 (twice), 32 and 16 | moved to `edit/constants.py` as DISGUISE, UNSAFE_UPLOAD, MAX_SUFFIX, HISTORY_TEXT_MAX, VIEW_ONLY_EXT, MAX_NAME_BYTES (cross-referenced with `web/src/lib/edit/constants.ts`), MAX_UPLOAD_EXT_BYTES and TMP_NAME_TRIES | Plan §1.3 and §4.1. WriteGuard.check_name and the upload-name shortening spelled 255 separately | edit/* | NFR-LIMIT-SRV-22…24, -26, NFR-SEC-13 |
| S4d | `edit.py`: EditError | moved to `edit/errors.py` | Needed: every edit refusal and the routes' `err()` | edit/* | FR-EDIT-14 |
| S4d | `edit.py`: `_bad_char`, `_sanitize_upload_name`, `_suffixed` | moved to `edit/names.py` as bad_char, sanitize_upload_name, suffixed | Shared by the guard and uploads across modules, so now public (plan §1.2) | edit/guard.py, edit/upload.py | FR-EDIT-10, -11, NFR-LIMIT-SRV-22 |
| S4d | `edit.py`: Loc, WriteGuard | moved to `edit/guard.py`; `rel.startswith("/") or rel.startswith("\\")` became `rel.startswith(("/", "\\"))` | Plan §2.1. Same test (ruff PIE810) | edit/editor.py | FR-EDIT-11, -12, NFR-SEC-12, -13 |
| S4d | `edit.py`: Editor (init, marker, `_run`, `_current`, `_history_save`, `_atomic_write`, `_mkdirs`, `_make_parents`, `_result`) | moved to `edit/editor.py`; `class Editor(FileOps, RecoveryOps, UploadOps)` | Keeps the one Editor type that app, routes and tests use (`editor.wg`, the `wg.locate` swap in test_edit_integrity.py still works on the instance). The mixins import nothing from editor.py, so there is no cycle | app (import unchanged, through the barrel) | FR-EDIT-02, -13, -14, NFR-REL-01, NFR-SEC-06, -14 |
| S4d | `edit.py`: Editor.save, mkdir, move, copy, delete | moved to `edit/ops.py` (FileOps); `e.errno == 18  # EXDEV` became `errno.EXDEV` (18 on macOS and Linux) | Plan §2.1 | — | FR-EDIT-02…06, NFR-REL-02, -03 |
| S4d | `edit.py`: Editor.trash_list … history_restore, audit_recent | moved to `edit/recovery_ops.py` (RecoveryOps); the unused `man` in history_restore became `_man` | Plan §2.1 | — | FR-EDIT-07…09 |
| S4d | `edit.py`: Editor.prepare_upload_name, upload | moved to `edit/upload.py` (UploadOps) | Plan §2.1 | — | FR-EDIT-10, NFR-LIMIT-SRV-23 |
| S4d | `edit_routes.py`: `_Body`, SaveBody … HistoryRestoreBody | moved to `edit/models.py` | Plan §2.1 | edit/routes.py | FR-EDIT-02…10 |
| S4d | `edit_routes.py`: register_edit_routes (file removed) | moved to `edit/routes.py`; `GET /api/edit/audit`'s `limit: int = 100` now reads AUDIT_RECENT_DEFAULT (100) | Plan §2.1. No shim: app.py was the only importer | app.py (one import line) | FR-EDIT-*, NFR-LIMIT-SRV-18, -19 |
| S4d | `recovery.py` (file removed): ID_RE, RecoveryError, new_id, check_id; History; Trash; Audit | moved to `edit/recovery/{ids,history,trash,audit}.py`, re-exported by `edit/recovery/__init__`. Audit's 100 / 1000 / 2048 named AUDIT_RECENT_DEFAULT, AUDIT_RECENT_MAX, AUDIT_LINE_BYTES | Plan §2.1. No shim: edit.py was the only importer | edit/editor.py, edit/recovery_ops.py | FR-EDIT-06…09, NFR-REL-04 |
| S4d | `recovery.py`: fsync_dir, `_fsync_tree`, move_any, tree_stats | moved to `fsops.py` (S5 moves fsops to `fs/fsops.py`, as plan §2.1 says). move_any's lazy `from .fsops import …` is gone; the AT_FDCWD expression is `fsops._AT_FDCWD`; `_fsync_tree` joins its two `with` lines (ruff SIM117) | Needed by Trash only. File-system primitives belong with rename_noreplace and fd_path. The lazy import was a workaround, not an optional dependency | edit/recovery/trash.py | NFR-REL-04, FR-EDIT-06, -07 |
| S4d | `seen.py`: SNAPSHOT_MAX_CHARS, SNAPSHOTS_TOTAL_CHARS, SNAPSHOTS_MAX, SEEN_MAX_PER_ROOT, SHA256_HEX; `available()`'s literal 30 | moved to `seen/constants.py`; the 30 s is named RETRY_AFTER_FAILURE_S | Plan §4.1 | seen/* | NFR-MEM-CAP-09, FR-SEEN-10 |
| S4d | `seen.py`: SCHEMA, `_UNSET`, utf16_len, `_rec`, SeenDB, seen_disabled_reason | moved to `seen/db.py`; `_UNSET` became UNSET (routes use it too). The `# noqa: S608` (a rule this repo does not enable, ruff RUF100) is now a plain comment | Plan §2.1 | roots (through the barrel) | FR-SEEN-10, NFR-REL-14, NFR-SEC-15 |
| S4d | `seen.py`: text_if_digest, docx_text_if_digest | moved to `seen/digest.py`; the lazy docx import stays (mammoth loads on first use) | Plan §2.1 | seen/routes.py | FR-SEEN-04, -09 |
| S4d | `seen.py`: GetBody … RenameBody, SEEN_JSON_MAX | moved to `seen/models.py` (SEEN_JSON_MAX is RootGate's body budget, so it lives with the HTTP bodies, not in the domain constants, which import no `deltadeck.api`) | Plan §1.1: the domain does not import api | roots (through the barrel) | FR-SEEN-11, NFR-LIMIT-SRV-30 |
| S4d | `seen.py`: register_seen_routes and the ten closures inside it (invalid_body, ctx, hidden_of, notify, run, seen_load … seen_not_found) | moved to `seen/routes.py` at module level. register_seen_routes keeps `SeenState(db, current)` in `app.state.seen`, adds the same exception handler, and registers the same functions in the same order (catch-all last). `ctx(request, root)` returns a `Ctx` (inner, db; `.root`, `.store`, `.hidden()`, `.notify()`) or the same refusal; hidden_of and notify became Ctx methods. The commit-text choice in seen_commit is now `_commit_text` | Plan §2.1 ("handlers moved to module level with a ctx() helper"). Shorter handlers, no per-app closures. The handlers take `request: Request` (FastAPI injects it; no query or body field added) | roots (call unchanged) | FR-API-04, FR-SEEN-01…12 |
| S4d | `tests/seen/test_routes.py`: `from deltadeck.seen import SEEN_FILE` | now `from deltadeck.core.layout import SEEN_FILE` | seen only re-exported a layout constant by accident. The barrel does not carry it | — | FR-SEEN-10 |
| S4d | `desktop.py` (file removed): BridgeError, check_bridge, BridgeClient, `_read_response`, REQUEST_MAX, RESPONSE_MAX | moved to `desktop/bridge.py`; `64 * KB` and `1 << 16` named BRIDGE_STREAM_LIMIT (same 65536); 16, 33/127 and 2 named TOKEN_MIN, PRINTABLE_FIRST/PRINTABLE_END, STATUS_LINE_PARTS | Plan §2.1, §4.1 | desktop/* | FR-CLI-09, NFR-LIMIT-PDF-05 |
| S4d | `desktop.py`: `_detail` | moved to `desktop/bridge.py` as bridge_detail | Used by two modules now (picker, pdf) | desktop/picker.py, desktop/pdf.py | FR-CLI-09 |
| S4d | `desktop.py`: bridge_picker; BridgePdfRenderer, PDF_SLACK_S, PDF_STATUSES | moved to `desktop/picker.py`, `desktop/pdf.py`; status literals 200/401/409 compare against HTTPStatus (an IntEnum, the same ints) | Plan §2.1 | — | FR-CLI-09, FR-DESK-PDF-* (server side), NFR-LIMIT-PDF-06 |
| S4d | `desktop.py`: READY_PREFIX, HARD_EXIT_S, GRACEFUL_S, ready_line, bound_port, make_server, `_stdin_eof`, start_stdin_watchdog | moved to `desktop/server.py` | Plan §2.1 | cli (through the barrel) | FR-CLI-08, NFR-LIMIT-PROC-01, NFR-REL-10 |
| S4d | `desktop.py`: `log = logging.getLogger("deltadeck.desktop")` | removed | Not needed: never used, and no handler or config names that logger | — | — |
| S4d | `tests/edit/test_edit_ops.py`: `monkeypatch.setattr("deltadeck.edit.HISTORY_TEXT_MAX", 8)` | retargeted to `deltadeck.edit.recovery_ops.HISTORY_TEXT_MAX`, the module that reads it. With the old string the test fails (checked): the barrel patch is a no-op | Monkeypatch rule (§1.4). It is the only string or module-attribute patch on these modules. The other two patches are on instances (`db._write_commit`, `editor.wg.locate`) and still apply | — | FR-EDIT-08, NFR-LIMIT-SRV-24 |
| S4d | `scripts/size-baseline.json` (edit.py, seen.py), `scripts/ruff-baseline.json` (desktop.py, edit.py, recovery.py, seen.py) | entries removed (`--update`) | Every new module is under 250 code lines (seen/db.py is the largest at 253 lines with blanks) and ruff-clean, with no new baseline pair | — | — |
| S4d | cross-reference comments in `web/src/lib/changes/seen-store.ts`, `desktop/src/constants/{bridge,server,env}.ts` | re-pointed at `server/deltadeck/seen/`, `desktop/` (bridge.py, pdf.py, server.py) | The paths moved | — | — |
| S4d (review) | the `edit`, `edit.recovery`, `seen` and `desktop` barrels: re-exports nobody imports (edit: HISTORY_TEXT_MAX, MAX_SUFFIX, VIEW_ONLY_EXT, EditError, Loc, WriteGuard; recovery: ID_RE, check_id, new_id; seen: the four limits, utf16_len, text_if_digest, docx_text_if_digest; desktop: REQUEST_MAX, RESPONSE_MAX, BridgeError, PDF_SLACK_S, PDF_STATUSES, HARD_EXIT_S, READY_PREFIX, bound_port) | removed from the barrels; each `__init__` now re-exports only what `app`, `cli`, `roots`, `edit.editor`, `edit.recovery_ops` and the tests import | Not needed (plan §1.4: the barrel carries what importers use). A re-exported constant such as `deltadeck.edit.HISTORY_TEXT_MAX` invites the silently dead patch the monkeypatch rule forbids; without it, such a patch fails with AttributeError | — (no importer used them) | — |

Left alone: `scripts/bench/harness/driver.mjs` and `plan-repo.json` still open `server/deltadeck/edit.py` and
`seen.py` in the `open`/`mem` phases (also `readers.py`, `git.py`, `search.py`, `store.py` from S4a–c and S5).
They are re-pointed once, after the parallel S4 tracks, so that the tracks do not conflict on the same lines
and the open/mem numbers change in one place. The `lat` phase opens none of them.

### S4D verification (§8, §8.2)

- **Checks:** pytest 461 passed, 1 skipped (462 collected, as before); check-ruff within the baseline (the
  desktop, edit, recovery and seen entries dropped: 76 findings in 25 files); check-sizes with the baseline
  shrunk (edit.py 622 and seen.py 420 gone, no new warning); check-test-imports ok; web test (357), lint
  (177 warnings), typegen, tsc; desktop test (27) and typecheck. Each commit was checked on its own: the
  edit commit's tree (exported, on `PYTHONPATH`) passes the edit, api, seen, roots and desktop tests
  (137). `import deltadeck.{edit,edit.routes,edit.recovery,seen,desktop,desktop.server,app,cli}` works in
  a fresh interpreter for each.
- **Parity:** a TestClient script sent 84 requests to a RootSwitcher with editing and reveal on, on the
  old and the new sources: every edit operation, with its refusals (409 conflicts with `current`, 404,
  413, 415, the path and name rules, symlinks, the deny list, trash and history ids, bad uploads and
  multipart, 422 bodies, the missing token) and every /api/seen* route (the ctx refusals, commit by text,
  by digest and .docx digest, 403 paths, 422, the catch-all 404, the missing root token). Status, every
  header (in order) and the body were identical, after masking times, ids and tokens.
- **FR/NFR:** FR-EDIT-01…14, FR-SEEN-01…12, FR-CLI-08, -09, FR-DESK-PY-* (server side: the bridge
  picker, the PDF renderer, the ready line and the watchdog) and FR-API-04; NFR-REL-01…04, -10, -14;
  NFR-SEC-06, -12…15, -23; NFR-LIMIT-SRV-18, -19, -22…24, -26, -30; NFR-LIMIT-PDF-05, -06;
  NFR-LIMIT-PROC-01; NFR-MEM-CAP-09. They hold through their tests and the parity run. Code columns are
  updated for every row that named edit.py, edit_routes.py, recovery.py, seen.py or desktop.py.
- **Perf (`SKIP_BUILD=1 PHASES=lat`, ports 9150+):** four valid runs, alternating. The "before" runs used
  an export of the base commit on `PYTHONPATH`. One more "before" run lost its repo server to an outside
  shutdown and was thrown away. The machine was loaded by the other tracks (load average 11 to 34).
  Pair 1 (before without `web/out`, after with it, because the wheel check built the UI): tree-repo and
  search-repo-render moved by +41% / +49%. tree-repo also served 44% more bytes, so the browsed repo
  changed, not the code. The other metrics were −9% to −87%. Pair 3 (load falling from 27 to 11): after
  faster on every metric (−12% to −75%). Cross pair (after 2 against before 3, load rising to 34 during
  after 2): mixed, −42% to +23%, plus git-status-repo +310% (25 ms; 3 ms in the other after runs). None
  of the `lat` routes runs code that moved. An interleaved TestClient microbenchmark (3 × old/new, 2000
  requests per route) of GET /api/seen, POST /api/seen/get and GET /api/edit/trash gave new ≤ old in
  each pair (e.g. 2965 vs 3120 µs, 2916 vs 2747 µs, 2120 vs 2187 µs in the quietest pair). Verdict:
  noise, no regression.
- **V-pkg self-check:** the wheel (`uv build --wheel`, after `npm run build`) contains `deltadeck/edit/*`,
  `deltadeck/edit/recovery/*`, `deltadeck/seen/*`, `deltadeck/desktop/*` and `ui/index.html`, and none of
  the removed modules. Installed in a fresh venv, `deltadeck --self-check` prints `DELTADECK_SELF_CHECK
  ok`. A server started from the wheel serves the UI (`/` 200), saves through PUT /api/edit/file with the
  edit token, and answers GET /api/seen and POST /api/seen/commit with the root token.

## S4 merge

The bench files that still opened removed modules now open files of the same kind in the new packages:
`plan-repo.json` (`rapid`) opens `seen/db.py` and `readers/text.py` in place of `seen.py` and `readers.py`;
`driver.mjs` (navigation and leak lists) opens `edit/guard.py` and `readers/text.py` in place of `edit.py`
and `readers.py`. NFR-PERF-OPEN-07 measures root2's frozen `readers.py` fixture (`plan-root2.json`), not
the server module, so it keeps its file and its label now says so; NFR-PERF-OPEN-03 is labelled
`fs/names.py`. Comments naming `seen.py` in `api/paths.py`, `hiding_routes.py` and
`web/src/lib/api/routes.ts` point at `seen/routes.py`.

## S5 (1/4): fs/ guard split

`paths.py` (601 lines) became six modules in `fs/`. Every importer (18 source modules, 11 test files)
now imports from the module that defines the name, so no shim is left at `paths.py`. `hiding.py` keeps its
lazy imports (now of `fs.verdict`, `fs.relpath`, `fs.guard`, `fs.filetypes`): `fs/guard.py` imports
`hiding.UserRules` / `EMPTY_RULES` at the top, as `paths.py` did, and that cycle is broken in step 2.

| Phase | What (old path:symbol) | Action (removed / merged into / shim) | Why (which of the 4 questions) | Dependents updated | FR/NFR checked |
|---|---|---|---|---|---|
| S5 | `paths.py` (whole module) | split into `fs/filetypes.py`, `fs/relpath.py`, `fs/verdict.py`, `fs/guard.py`, `fs/guard_verdicts.py`, `fs/resolve.py`; deleted, no shim | Plan §2.1. No importer is left (grep over server, scripts, desktop, packaging), so a shim would have no user. Nothing patches `deltadeck.paths.*` (no monkeypatch target to retarget) | app, store, hidden, hiding (lazy), file_routes, edit/{editor,guard,ops,upload}, git/{blob,link,repo,routes,status}, search/querying, seen/routes; 11 test files | FR-HIDE-01…06, -09, -19, -20, FR-READ-02, -15, FR-EDIT-12, FR-SEC-10 |
| S5 | `EXT_KINDS`, `INLINE_MIME`, `ext_of`, `is_binary_file`, `is_dockerfile`, `kind_of`, `mime_of` | moved to `fs/filetypes.py`. The `for _kind, _exts …` loop that built EXT_KINDS is one dict comprehension (same keys, same order, no leftover `_kind`/`_exts`/`_e` module globals); the `8192` in is_binary_file is `BINARY_SNIFF = 8 * KB` | Shorter; named constant, same value | file_routes, store, hidden, edit, git, search, seen | FR-READ-02 |
| S5 | `PATH_MAX`, `PathError`, `check_rel`, `Resolved` | moved to `fs/relpath.py` | Plan §2.1 | hiding, search/querying, seen/routes, git, edit/guard, hidden | NFR-LIMIT-SRV-27, FR-READ-15 |
| S5 | `ALWAYS_HIDDEN`, `Verdict`, `NEVER` … `HIDE_CHOICE`, `_STOP`, `_Rules` | moved to `fs/verdict.py`; `_STOP` → `STOP`, `_Rules` → `Rules` (used by guard and guard_verdicts now). `UserRules` is imported there under TYPE_CHECKING only | §1.2: cross-module names lose the underscore. No importer used the private names | guard, guard_verdicts, hidden, store, hiding | NFR-SEC-11, FR-HIDE-03 |
| S5 | `class PathGuard` (444 lines) | `fs/guard.py` PathGuard (state, rule sets, listings cache, data-dir exclusion, name rules, inside, rel_of) composed from the mixins `GuardVerdicts` (`fs/guard_verdicts.py`: classify, `_fold_child`, verdict_at, verdict, hidden_reason, `_ignore_hidden`, rel_hidden, disk_names, disk_hidden) and `GuardResolve` (`fs/resolve.py`: `_refused`, resolve, resolve_file, file_ok) | Plan §2.1; each file under 250 lines. A script compared `inspect.getsource` of every PathGuard method, old against new: identical except resolve (next row). `dir(PathGuard)` is the same set | — | FR-HIDE-*, FR-READ-15 |
| S5 | `PathGuard.resolve`: `rel.startswith("/") or rel.startswith("\\")` | `rel.startswith(("/", "\\"))` | Same test (PIE810); the moved line would have been a new ruff finding in a new file | — | FR-READ-15 |
| S5 | `hidden.GitIgnored.covers`: its ancestor loop | merged into the module's `_below_any(rel, paths)` (the same loop) | Duplicate; also keeps hidden.py within its size baseline after the split imports (339 → 335) | — | FR-HIDE-07, -21 |
| S5 | `store.Entry.to_json` | the dict literal on two lines instead of four (same keys, same order) | Keeps store.py at its size baseline (852) after the split imports | — | FR-API-* (tree) |
| S5 | ruff baseline `paths.py` (PIE810 1); size baseline `paths.py` 514, `hidden.py` 339 → 335 | removed / shrunk (`--update`) | File gone; the new modules have no findings | — | — |
| S5 | comments and docs naming `paths.py` | `hiding.py` module docstring, `fs/__init__.py` docstring, `web/src/lib/highlight/languages.ts` (EXT_KINDS now in `fs/filetypes.py`); Code columns of FR-HIDE-01…06, -09, -19, -20, FR-READ-02, -15, FR-EDIT-12, FR-SEC-10, NFR-LIMIT-SRV-27, NFR-SEC-11 | Symbol references follow the move | — | the rows named |
| S5 | `scripts/bench/harness/plan-repo.json` rapid list: `server/deltadeck/paths.py` | `server/deltadeck/fs/guard.py` | The file is gone (`rapid` opens a Python module of the same kind; re-baseline at F) | — | NFR-PERF-OPEN-* |

- **Monkeypatches:** none to retarget. No test patches `deltadeck.paths.*` or an attribute reached
  through it (grep over `server/tests`), so there is no patch to prove live in this step.
- **Import cycles:** each `fs/` module, `hiding`, `hidden`, `store` and `app` imports on its own in a
  fresh interpreter, and `pkgutil.walk_packages` over `deltadeck` imports every subpackage.
- **Checks:** pytest 462 passed; check-ruff within baseline (40 findings in 18 files); check-sizes ok
  (20 baselined offenders, 5 warnings; the new modules are 42 to 228 lines); check-test-imports ok; web
  357 tests pass, lint 177 warnings (0 errors), typegen, tsc and build ok; desktop 27 tests pass,
  typecheck ok.
- **Perf (`SKIP_BUILD=1`, ports 9300+, "before" = a worktree at 0834109 with its own venv):** the first
  two start+lat pairs (before first in each) flagged `lat.tree-big` +38% to +178% and slowed every lat
  route, including config and csv, which run no moved code. The crossovers below show it was the
  second slot under load (load average 7 to 11), not the code. Interleaved microbenchmark of old
  `paths.PathGuard` against `fs.guard.PathGuard` (3 rounds, best of 5): resolve ×5000 518/518/520 ms vs
  515/527/539, verdict ×20000 54/56/54 vs 54/54/56, Store.full_scan on the 20k folder 85/86/88 vs
  86/89/86. Then `lat` alone, after/before/crossovers in order A B X Y Y X B A (X = new code on the old
  folder, Y = old code on the new folder via `BENCH_PYTHON`; load 3.5 to 5.5): tree-big 142/148 after,
  146/146 before, 141/144 X, 150/146 Y; every other route within ±0.6 ms. `start` alone (A B B A, then
  X Y): cold big config 402/406 vs 403/406 ms, cold big index 3699/3820 vs 3851/3862 ms, warm repo and
  big index within ±4%. Cold repo index 1.41 s after vs 2.08 s before follows the folder, not the code
  (X 2.09 s, Y 1.41 s): the old worktree has 1038 indexable files, this one 904. Verdict: no regression.

## S5 (2/4): hiding/ package

`hiding.py` (826 lines), `hidden.py` (367) and `hiding_routes.py` (113) are now the `hiding/` package:
`rules` (150 lines), `prefs` (141), `tracked` (113), `service` (85), `update` (255), `settle` (93), `items`
(125), `limits` (36), `gitignored` (227), `listing` (157) and `routes` (114). The package keeps the old
name, so its `__init__.py` re-exports what importers use (`from deltadeck.hiding import Hiding, ...` in
app and tests does not change). The three old files are deleted with no shim: their only importers
(app, store, roots, fs/guard, fs/verdict and 7 test files) now import from the package.
`Hiding` is composed from the mixins `HidingTracked`, `HidingUpdater`, `HidingSettler` and `HidingItems`,
the same way `PathGuard` is composed in step 1. **The fs ↔ hiding cycle is gone.** No hiding module imports `fs.guard` at run time:
`update()` calls `guard.make_rules` on the instance it already holds (a staticmethod), and
`gitignored`/`listing` import `PathGuard` and `GitRepo` under TYPE_CHECKING only. `GitError` now comes from
`git.process`, because `git.repo` imports `fs.guard`; it is the same class. So `fs.guard` and `deltadeck.hiding`
import in either order, and the lazy imports of `fs.verdict`, `fs.relpath`, `fs.guard`, `fs.filetypes` and
`git.constants` became top-level imports. `rules.py` imports only `fs.pathnames`, a leaf that imports nothing but
`core`, for `fold`. This is how "UserRules with no fs import" is read here: nothing from the guard side
of fs. Moving `fold` out of fs would undo S2's decision.

| Phase | What (old path:symbol) | Action (removed / merged into / shim) | Why (which of the 4 questions) | Dependents updated | FR/NFR checked |
|---|---|---|---|---|---|
| S5 | `hiding.py` (whole module) | split into `hiding/{rules,prefs,tracked,service,update,settle,items,limits}.py`; deleted, no shim | Plan §2.1. The package barrel keeps `deltadeck.hiding.*` imports working | app, fs/guard, fs/verdict; tests via the barrel | FR-HIDE-*, FR-SEC-08, NFR-REL-06 |
| S5 | `hidden.py` (whole module) | `HiddenEntry`, `GitIgnored`, `_below_any` → `hiding/gitignored.py`; `list_hidden_dir`, `count_files` → `hiding/listing.py`; deleted, no shim | Plan §2.1 (`hidden→hiding`). Nothing is left to import it, so no shim | store, app, test_hidden_gitignored, test_hidden_listing, test_git_toggle, test_tree_listing | FR-API-03, FR-HIDE-02, -07, -12, -19, -21 |
| S5 | `hiding_routes.py` | moved to `hiding/routes.py`; no shim. The barrel does not re-export it, because the domain must not pull in the HTTP layer | Plan §2.1. Its only importer was roots | roots | FR-API-04, FR-HIDE-10…15 |
| S5 | `hiding.MAX_*`, `APPLIED_MAX`, `ITEMS_MAX`, `TRACKED_*`, `SETTLE_*`; `hidden.IGNORED_TIMEOUT`, `SCOPED_*`, `HIDDEN_LIST_MAX`, `LISTING_EVERY_S`, `COUNT_*`; `hiding_routes.COUNT_PATHS_MAX` | moved to `hiding/limits.py`, grouped by topic, values unchanged | §1.3: one feature, one limits file | every hiding module | NFR-LIMIT-HID-01…09, NFR-LIMIT-GIT-09…11, NFR-LIMIT-DUP-08, -09 |
| S5 | `hiding._LOCK` | `hiding/prefs.py:PREFS_LOCK` (still one lock, R3) | update.py uses it, so §1.2 drops the underscore | update | FR-HIDE-14 |
| S5 | `hiding._escape_path`, `hiding._literal` | `rules.escape_path`, `rules.literal_part` | Used across modules: escape_path by tests, literal_part by prefs (§1.2) | test_rules (no longer aliases `_escape_path`), prefs | FR-HIDE-08, -14 |
| S5 | `Hiding.update` (127 lines) | `HidingUpdater.update` (validate → lock → `_merge` → `_save` → `_install_later`). `_merge` runs steps 1–6 through the module helpers `_merged_rules`, `_apply_hides`, `_apply_shows`, `_drop_needless_shows`, `_without`, and `_Choices`, which replaces the `drop` closure and keeps shows/hides/keep together. `Hiding._validate` → module `_validate` (its nested `paths()` → `_clean_paths`). The git and dot steps share `_bare_rules` (it was two copies of the same `make_rules` call) | Over 60 lines (§1.6). Steps, error order and messages are unchanged, and the rule set still holds the live dicts and Counter | — | FR-HIDE-09, -13 |
| S5 | `Hiding.items` (90 lines) | `HidingItems.items` plus `_hidden_rows`, `_shown_rows`, `_dot_rows`, `_git_rows`, `_dot_tops`, `_row` | Over 60 lines. Append order, the point where git_fn is read and the sort are unchanged | — | FR-HIDE-11 |
| S5 | `Hiding.items` local `row()`, `HiddenEntry.to_json` | merged into `gitignored.item_json(head, rule, extra, choice)` | Duplicate tails (rule, extra, choice, kind, ext). Keys and key order are unchanged | — | FR-HIDE-11, FR-API-02, -03 |
| S5 | `Hiding._always()` | removed; `state()` reads `ALWAYS_HIDDEN` | Not needed: it existed only to lazy-import the tuple | — | FR-HIDE-10 |
| S5 | ruff: `hiding.py` F821 (`Change` unimported), FURB188 ×2, RUF023, PLR2004 (`2`), BLE001 ×2; `hidden.py` UP035; `hiding_routes.py` B008 | F821: `from ..store import Change` under TYPE_CHECKING in settle.py (a runtime import would be a store→hiding→store cycle). FURB188: `removeprefix` (same result). RUF023: `__slots__` sorted. PLR2004: `PREFS_VERSION = 2`, also used for the `file_version` default and the saved `"version"`. UP035: `collections.abc.Callable`. B008: module-level `COUNT_PATHS = Query(default=[])` (FastAPI got one shared FieldInfo before too). BLE001: `# noqa: BLE001 - <the reason already in the comment>`, as in `pdf/renderer.py` | The moved lines would otherwise be new findings in new files; the fixes are behaviour-neutral | baselines: the 3 entries removed (`--update`) | — |
| S5 | size baseline `hiding.py` 706, `hidden.py` 335 | removed (`--update`) | Files gone; every new module is under the 250-line warning | — | — |
| S5 | barrel `deltadeck.hiding.SETTLE_WAIT_S` | not re-exported (R2 says it "stays reachable") | A re-export would make `monkeypatch.setattr("deltadeck.hiding.SETTLE_WAIT_S", …)` silently do nothing (R1). Without it the old patch string raises: tried in conftest, 25 errors | conftest | R1, R2 |
| S5 | `test_items_settle_a_pending_update`: `setattr(hiding_mod, "SETTLE_WAIT_S", 0.0)` | removed | Dead before and after the split: its only reader, `settle_after_update`, is patched out in the same test. Patching it to `None` still passes | — | FR-HIDE-11 |
| S5 | comments and docs naming `hiding.py`, `hidden.py`, `hiding_routes.py` | config.py, fs/guard.py, fs/verdict.py, api/paths.py, `web/src/lib/hiding/api.ts`; the Code columns of FR-API-03, -04, FR-HIDE-02, -05…15, -19, -21, FR-SEC-08, NFR-LIMIT-GIT-09…11, NFR-LIMIT-HID-01…09, NFR-LIMIT-DUP-08, -09, NFR-REL-06 | Symbol references follow the move | — | the rows named |
| S5 | bench: `server/deltadeck/hiding.py` in run.sh (lat), bundle.mjs, driver.mjs, plan-repo.json | `server/deltadeck/hiding/update.py` (plan needle "validate a change of a folder"). Labels (`file-hiding.py`, `S2c-hiding.py-*`) are kept so the baseline keys still match; re-baseline at F. code.mjs keeps coderoot's frozen hiding.py | The file is gone. NFR-PERF-API-04, -OPEN-04 and NFR-MEM-TAB-03/04 name the new file | — | NFR-PERF-API-04, NFR-PERF-OPEN-04, NFR-MEM-TAB-03, -04 |

- **Monkeypatches retargeted to the module that reads the value, each proven live.** Each was
  broken on its own with bytecode caches cleared, the named test was run, and the patch was restored:
  - conftest: `deltadeck.hiding.limits.SETTLE_WAIT_S`. settle.py reads `limits.SETTLE_WAIT_S` at call
    time (R2). Setting it to 0.0 instead of 30 made 24 hiding tests fail.
  - `items.ITEMS_MAX` (test_items_cap).
  - `listing.COUNT_CAP` (test_count_cap), `listing.COUNT_BUDGET_ENTRIES` (test_count_budget_null) and
    `listing.HIDDEN_LIST_MAX` (test_hidden_listing).
  - `gitignored.GitIgnored._query` (test_items_queries_git_throttled).
  - `limits.SETTLE_WAIT_S` (test_update_answers_before_a_big_scan: hung, then failed).
  - `service.Hiding.settle_after_update` (test_items_settle_a_pending_update).
  - `tracked.TRACKED_EVERY_S` (test_new_commit_shows_after_pass) and `tracked.tracked_keep`
    (test_tracked_query_once_at_open).

  Each of these failed once disabled. `gitignored.LISTING_EVERY_S`
  (test_git_ignored_visible_by_default_listed) is read, since `None` makes the test fail, but the test
  does not depend on the value 0.0. It was kept.
- **Parity:** one scripted HTTP scenario ran on 0834109 and on this branch. It covered state, 14 items
  listings, 7 trees, 23 updates (including the 400s for nothing, a bad rule, a bad path, show+hide, inside
  a hidden folder, protected, never), hide_git and hide_dot flips, pattern removal, count (including the
  400), /api/hidden and the saved hiding.json. The output was byte-identical apart from file mtimes.
- **Import cycles:** `fs.guard`, `fs.verdict`, every `hiding.*` module, `store`, `app` and `roots`
  each import alone in a fresh interpreter. `pkgutil.walk_packages` over `deltadeck` imports everything.
- **Checks:**
  - pytest: 462 passed.
  - check-ruff: within baseline, 31 findings in 15 files. The `hiding.py`, `hidden.py` and
    `hiding_routes.py` entries were removed.
  - check-sizes: ok, with 18 baselined offenders and 5 warnings, none in `hiding/`.
  - check-test-imports: ok.
  - web: 357 tests pass; lint shows 177 warnings and 0 errors; typegen, tsc and build are ok.
  - desktop: 27 tests pass; typecheck is ok.
- **Perf (`start lat`, ports 9340+, `SKIP_BUILD=1`):** "before" is a worktree at 0834109 with its own venv
  and its own harness, so its `file-hiding.py` opens `hiding.py`. The runs went in the order
  B A A B, then the crossovers X Y Y X. X is the new code on the old folder and Y the old code on the new
  folder, via `BENCH_PYTHON`. Load average was 9 to 27.
  - Big-folder metrics match across all 8 runs: cold index 3.7 to 4.1 s, warm 485 to 530 ms, tree-big
    139 to 148 ms, search-big 29.7 to 31.3 ms.
  - Repo metrics differ between the folders, not the code. This worktree has 913 indexable files and the
    old one has 680. Cold repo index is 1.40 to 1.59 s after (Y 1.40 to 1.43 s) against 0.66 to 0.77 s
    before (X 0.65 to 0.67 s). tree-repo is 7.9 to 8.2 ms after (Y 7.9 to 8.0) against 6.0 to 6.4 before
    (X 6.0 to 6.2). search-repo-render is 21.8 to 22.0 ms after (Y) against 16.1 to 17.5 before (X).
  - Every other route is within ±0.4 ms.
  - Verdict: no regression.

## S5 (3/4): tree/ package

`store.py` (958 lines) is now the `tree/` package: `entries` (89 lines), `scopes` (65), `verdicts` (137),
`scan` (225), `apply` (189), `apply_steps` (124), `backstop` (126), `pubsub` (37) and `store` (121). `Store`
is composed from the mixins `TreeVerdicts`, `TreeScanner`, `TreeApplier`, `TreeBackstop` and `TreeScopes`,
the same way `PathGuard` and `Hiding` are. It holds its live-update streams as a `Broadcaster` (`Store.bus`),
which is composition, not a mixin. `store.py` is deleted with no shim. Its importers (app, events,
reconcile, edit/editor, search/{index,maintenance,selection,querying}, hiding/settle under TYPE_CHECKING, and
11 test files) import from `deltadeck.tree`, whose barrel exports `Store`, `Entry`, `Change`, `STREAM_CLOSED`
and `pacer`. The store ↔ reconcile `__getattr__` shim is deleted. Its users were 3 test files reaching
reconcile names through `store_mod`, and they now import `deltadeck.reconcile`. Step 4 moves them on to
`watch/`. With the shim gone, tree imports nothing from reconcile, and reconcile imports tree at the top level.

| Phase | What (old path:symbol) | Action (removed / merged into / shim) | Why (which of the 4 questions) | Dependents updated | FR/NFR checked |
|---|---|---|---|---|---|
| S5 | `store.py` (whole module) | split into `tree/{entries,scopes,verdicts,scan,apply,apply_steps,backstop,pubsub,store}.py`; deleted, no shim | Plan §2.1 (`store→tree`). Every importer was updated, so a shim would have no user | app, events, reconcile, edit/editor, search ×4, hiding/settle, 11 tests, helpers/store, helpers/watch | FR-API-02, FR-LIVE-01, -07, -08, FR-HIDE-07, -16, -18, FR-EDIT-14, FR-SEEN-12 |
| S5 | `store.__getattr__`, `_RECONCILE_NAMES` | removed | §1.7 lists it as real dead code once the tests are retargeted. It hid the store ↔ reconcile cycle | test_watch_loop, test_intervals_mounts (`reconcile_mod.*`, `from deltadeck.reconcile import _apply_batch, watch_loop, backstop_intervals`), helpers/watch (`Reconciler`) | NFR-LIMIT-WATCH-* |
| S5 | `Store._apply_scopes_inner` (148 lines) | `TreeApplier._apply_scopes_inner` (about 15 lines) → `_expand_scopes` (links and other spellings), `_rescan` (into `apply_steps.Found`, with the ancestor-dir check), `_old_state`, `_commit` (diff, under the state lock) and `_install`. Rename inference is now pure functions: `apply_steps.file_diff`, `infer_renames` → `_known_moves`, `_same_name`, `_in_place` (with `_by_dir_sig`) | Over 60 lines (§1.6). Pass order, sort order, the list that `ch.modified.remove` mutates and the lock scopes are unchanged | — | FR-LIVE-08, NFR-REL-07 |
| S5 | 4 copies of `ch.renames.append(...)` + `renamed_from.add` + `renamed_to.add`; the twin `left_del`/`left_add` loops | merged into `apply_steps.Renames.pair` and `_by_dir_sig` | Duplicate code. Pairs are found in the same order | — | FR-LIVE-08 |
| S5 | `if sigs: with _state_lock: _commit_sigs(sigs)` ×2 (inner) and `with _state_lock: _commit_sigs(sigs)` ×2 (`_relist_locked`, `sweep`) | merged into `TreeApplier._record_sigs` | Duplicate code. With empty sigs, the two backstop sites no longer take the lock just to commit nothing. No state differs | — | FR-LIVE-07 |
| S5 | `Store.bind_loop`, `Store._loop` | removed, along with the `store.bind_loop(...)` call in the app lifespan | Not needed: `_loop` was written and never read (grep over server, tests and scripts) | app | FR-LIVE-01 |
| S5 | `store.log` (`getLogger("deltadeck.store")`) | removed | Not needed: nothing logged through it. reconcile keeps its own logger under the same name | — | — |
| S5 | pub/sub (`_subscribers`, `subscribe` … `_put`, `on_subscribe`) | `tree/pubsub.py:Broadcaster`, held as `Store.bus`. Store keeps one-line `subscribe`, `unsubscribe`, `subscriber_count`, `close_streams`, `publish` and `publish_event`, so the 14 call sites do not change. `on_subscribe` is on the bus (`store.bus.on_subscribe = ...` in app), and `_put` is `Broadcaster.put` | Plan §3 (Broadcaster by composition) | app; seen/test_routes (`store._subscribers` → `store.subscriber_count()`) | FR-LIVE-01, FR-SEEN-12, NFR-MEM-CAP-08 |
| S5 | `_dir_sig`, `_pacer`, `_under`, `_scope_test`, `_INSIDE` | `entries.dir_sig`, `entries.pacer`, `scopes.under`, `scopes.scope_test`, `verdicts.INSIDE` | Used across modules (§1.2): reconcile uses pacer, scan and backstop use INSIDE, apply and apply_steps use the scope helpers | reconcile, test_reconciler | NFR-LIMIT-WATCH-10, -11 |
| S5 | literals `4`, `20000`, `64`, `256` | `scopes.FEW_SCOPES`, `entries.KIND_CACHE_MAX`, `entries.CANCEL_CHECK_EVERY`, `pubsub.STREAM_QUEUE_MAX` (values unchanged) | §1.3. Covers ruff's 2 PLR2004 findings in `store.py` | ruff baseline: `store.py` entry removed (`--update`) | NFR-MEM-CAP-08 |
| S5 | size baseline `store.py` 852 | removed (`--update`) | File gone; every tree module is under the 250-line warning | — | — |
| S5 | comments and docs naming `store.py` | cli.py (the watchfiles lazy import is in reconcile.py; the comment was already stale), reconcile.py docstring; Code columns of FR-API-02, FR-HIDE-07, -16, -18, FR-EDIT-14, FR-SEEN-12, FR-LIVE-01, -07, -08, NFR-MEM-CAP-08, NFR-LIMIT-WATCH-10, -11, NFR-REL-07, -13 | Symbol references follow the move | — | the rows named |
| S5 | bench: `server/deltadeck/store.py` in the `rapid` list of plan-repo.json | `server/deltadeck/tree/scan.py` | The file is gone (rapid opens have no needle) | — | NFR-PERF-OPEN-* |

- **Monkeypatches retargeted to the module that reads the value, each proven live.** Each was
  broken on its own with bytecode caches cleared, the named test was run, and the patch was restored:
  - `entries_mod.RACY_NS` (`trusted_sigs`, read by `dir_sig`). Dropping the patch made
    test_directory_pass_relists_only_changed_directories fail.
  - `scan_mod.os.scandir` (read by `TreeScanner._walk`). Dropping the patch made the same test fail.
  - `scopes_mod.os.path.realpath` (read by `TreeScopes.scope_of`). The test asserts that realpath is never
    called, so removing the patch would prove nothing. Instead, `scope_of` was made to call realpath on every
    path, and test_small_batch_does_not_resolve_every_path failed.
  - `store_mod.<reconcile constant>` and `store_mod.mount_type` became `reconcile_mod.*`. These are reads,
    not patches, apart from the existing `reconcile_mod.mount_type` patch.
- **Parity:** a differential fuzz ran the old `store.py` (loaded from HEAD as a side module) and
  `tree.Store` on the same folders. It used 500 seeds of random creates, deletes, moves (same folder and
  across folders, half with known renames), edits, folder moves, mkdir and rmtree, then applied the result
  through `apply_scopes([""])`, `apply_scopes` with scopes and renames, `quick_check` or `sweep`. Across
  5357 changes (3055 renames, 1490 modified, 3085 with dirs_changed), `Change.to_json()`, `snapshot()` and
  the `_dir_sigs` keys were identical every time.
- **Import cycles:** every tree module, reconcile, events, app, hiding, hiding.settle, search, edit.editor,
  roots and cli each import alone in a fresh interpreter. `pkgutil.walk_packages` over `deltadeck` imports
  everything.
- **Checks:**
  - pytest: 462 passed.
  - check-ruff: within baseline, 29 findings in 14 files. The `store.py` entry was removed.
  - check-sizes: ok, with 17 baselined offenders and 5 warnings, none in `tree/`.
  - check-test-imports: ok.
  - web: 357 tests pass; lint shows 177 warnings and 0 errors; typegen, tsc and build are ok.
  - desktop: 27 tests pass; typecheck is ok.
- **Perf (`start lat`, ports 9360/9364, `SKIP_BUILD=1`):** "before" is a worktree at 0834109 with its own
  venv and harness. Runs went in the order B A A B, then the crossovers X Y (X is the new code on the old
  folder, Y the old code on the new folder, via `BENCH_PYTHON`), then A B B A. Load average was 1.8 to 3.7.
  Medians of the four B runs against the four A runs:
  - cold start 338 against 332 ms; cold repo index 1.47 against 1.48 s.
  - cold big index 4.11 against 3.97 s; B1 had an outlier at 5.6 s.
  - warm big index 524 against 509 ms; tree-big 141.4 against 144.4 ms; search-big 30.4 against 30.9 ms.
  - Every other route is within ±0.2 ms.
  - Warm repo start was 316 against 334 ms, with X1 at 382. Re-run in isolation (the same frozen folder,
    6 alternating warm starts each) it was 329 ms old against 328 ms new.
  - tree-repo (7.6 against 8.2 ms) and search-repo-render (28.9 against 22.3 ms) follow the folder, not the
    code. The new folder's tree is 7 % larger (131.6 against 122.6 KB; 922 against 859 indexable files).
    X gave 7.7 and 29.2, and Y gave 8.2 and 22.1.
  - Verdict: no regression.


## S5 (4/4): watch/ package

`reconcile.py` (444 lines) is now the `watch/` package: `mounts` (65 lines: the backstop interval
defaults, `REMOTE_FS`, `is_remote_fs`, `mount_type`, `backstop_intervals`), `reconciler` (269: the
degraded, wake, idle and burst constants, `_lower_priority`, `_wait_any`, `Reconciler`) and `watcher`
(135: the watcher constants, `INDEX_SETTLE_S`, `_index_changed`, `_apply_batch`, `watch_loop`). Each
constant sits in the module that reads it, so a test patch has only one possible target. The barrel
exports `Reconciler`, `backstop_intervals` and `watch_loop`, which are the names app imports.
`reconcile.py` is deleted with no shim. Its importers were app and 6 test files, and all of them were
updated. The store `__getattr__` shim was already deleted in step 3 (its row is there). Nothing in
the server, scripts, desktop or packaging names `deltadeck.reconcile` any more. Dependencies still go
one way: watch imports tree, and nothing under tree or hiding imports watch.

| Phase | What (old path:symbol) | Action (removed / merged into / shim) | Why (which of the 4 questions) | Dependents updated | FR/NFR checked |
|---|---|---|---|---|---|
| S5 | `reconcile.py` (whole module) | split into `watch/{mounts,reconciler,watcher}.py`; deleted, no shim | Plan §2.1 (`reconcile→watch`). Every importer was updated, so a shim would have no user | app; helpers/store, helpers/watch, watch/test_watch_loop, watch/test_intervals_mounts, hiding/test_misc_regressions, hiding/test_hidden_gitignored | FR-LIVE-03…06, FR-HIDE-05, -07, -18, NFR-LIMIT-WATCH-01…09, NFR-LIMIT-GIT-12, NFR-REL-07 |
| S5 | `mount_type` literals `"/sbin/mount"`, `timeout=5`, `"/proc/self/mounts"`, `>= 3` | `mounts.MOUNT_CMD`, `MOUNT_TIMEOUT_S`, `PROC_MOUNTS`, `MOUNTS_MIN_FIELDS` (values unchanged) | §1.3. This is the 5 s timeout that S2 deferred. It covers ruff's PLR2004 finding | ruff baseline | NFR-LIMIT-WATCH-02 |
| S5 | `subprocess.run([...], timeout=5)` with no `check` | `check=False` | ruff PLW1510. `False` is already the default | — | — |
| S5 | `check_clock`: `if jump: if kind != "full": ...` | one `if jump and kind != "full":` | ruff SIM102. Same order of evaluation and the same branches | — | FR-LIVE-06 |
| S5 | `_index_changed`: `except Exception` | kept, marked `# noqa: BLE001 - never break the watcher` | It is a deliberate catch-all. Its comment already said why | — | NFR-LIMIT-GIT-12 |
| S5 | `log = logging.getLogger("deltadeck.store")` | `reconciler.LOG_NAME`, with one `log` per logging module (reconciler, watcher) | Both modules log, and the logger name stays the same. A logger imported from another module hides the `exc_info` logging from ruff's BLE001 check on `watch_loop`, so each module builds its own | — | — |
| S5 | ruff baseline `reconcile.py` (BLE001, PLR2004, PLW1510, SIM102); size baseline `reconcile.py` 383 | removed (`--update`) | File gone. No watch module has a finding, and none is over the 250-line warning | — | — |
| S5 | comments and docs naming `reconcile.py` / `deltadeck.reconcile` | cli.py (the watchfiles comment), tree/store.py and tree/backstop.py docstrings; Code columns of FR-HIDE-05, -07, -18, FR-LIVE-03, -04, -05, -06, NFR-LIMIT-GIT-12, NFR-LIMIT-WATCH-01…09, NFR-REL-07 | Symbol references follow the move | — | the rows named |

| S5 | bench: driver.mjs waited for `"Per-folder hidden-file"` (the old hiding.py docstring) after opening `hiding/update.py` | waits for `"Hiding.update (HidingUpdater)"`, the first line of update.py's docstring | Found in review: since step 2 every "after" `mem` run timed out at S2c and silently dropped S2c, S2d and the S5 navigation scenarios (steps 2 and 3 ran `start lat` only, so nothing showed it). Labels are unchanged | — | NFR-MEM-TAB-03, NFR-MEM-SRV-01 |

- **Monkeypatches retargeted to the module that reads the value, each proven live** (broken on its own with
  bytecode caches cleared, the test run, then restored):
  - `watcher_mod.INDEX_SETTLE_S` (read by `_index_changed`'s task): set to 30.0,
    test_index_change_refreshes_tracked went from 0.13 s to 31 s, so the value is read at call time.
  - `watcher_mod.WATCH_SETTLE_S` (read by `watch_loop`): set to 30.0, a test_watch_loop test failed.
  - `mounts_mod.mount_type` (read by `backstop_intervals`): the `"smbfs"` stub changed to `"apfs"`, the
    intervals test failed.
  - The other `reconcile_mod.*` uses were reads of constants, now `reconciler_mod.*`, `watcher_mod.*` or
    `mounts_mod.*` (the module that defines each).
- **Import cycles:** every one of the 135 `deltadeck` modules (`pkgutil.walk_packages`) imports alone in a
  fresh interpreter, and `self_check` passes. app imports tree, watch and hiding eagerly, so `self_check`
  covers them without extra imports. Direction: watch → tree → hiding/fs; fs.guard → hiding.rules →
  fs.pathnames (a leaf that imports only core). hiding.rules imports nothing from the guard side of fs,
  which is what the plan's "no fs import" meant when `fold` still lived in config (base hiding.py already
  imported `fs.pathnames`); moving `fold` out of fs would undo S2.
- **Review of S5 as a whole** (steps 1–4): string literals of the old modules against the new packages
  differ only in docstrings, the removed `__getattr__` shim and `__slots__` names; no message, status,
  header, key or limit changed. No shims were added (no importer of an old path is left). Baselines only
  shrank (ruff: hidden, hiding, hiding_routes, paths, reconcile, store entries removed; sizes: the same
  five files removed). Requirement Code columns name the new files and symbols; every `file.py (symbol)`
  added in S5 was checked to exist in that file. The conftest `SETTLE_WAIT_S` patch (24 hiding tests fail
  at 0.0) and `entries_mod.RACY_NS` (2 reconciler tests fail without it) were re-proven live.
- **Checks:** pytest 462 passed; check-ruff within baseline (25 findings in 13 files); check-sizes ok (16
  baselined, 5 warnings, none in fs/, hiding/, tree/ or watch/); check-test-imports ok; web 357 tests,
  lint 0 errors and 177 warnings, typegen, tsc and build ok; desktop 27 tests and typecheck ok.
- **Perf (`start lat mem`, ports 9300/9310, before = worktree at 0834109):** B A A B for `start lat mem`,
  then `mem` alone A B B A after the driver fix. Load average 1.7 to 3.6.
  - cold big index 3.83/3.75 and 3.80/3.64 s before, 4.07/4.12 (A1) and 3.74/3.66 s (A2) after; A1 ran
    with a slow first start (379 ms) too, and A2 matches before.
  - warm big 497/479 ms before, 481/488 after; cold start 307–337 ms both; tree-big 142.5/141.4 before,
    148.4/139.1 after; search-big 30.9/30.3 before, 31.0/30.4 after.
  - tree-repo (7.5–7.7 against 7.9–8.9 ms) and search-repo-render (28–29 against 22–23 ms) follow the
    folder (925 indexable files here, 859 in the before worktree), as in steps 1–3.
  - Memory: server footprint 70/76/58–60 MB idle (repo/big/root2) on both sides; S2c/S2d server 59–71 MB
    and tab 144–171 MB on both sides; S5 after-2-min-gc tab 197–204 MB before, 198–200 after.
  - Verdict: no regression.

## W3

Shared components and hooks, with the duplicate call sites replaced in place (no component moved
between files; W4 splits them).

| Phase | What (old path:symbol) | Action (removed / merged into / shim) | Why (which of the 4 questions) | Dependents updated | FR/NFR checked |
|---|---|---|---|---|---|
| W3 | AlertDialog confirm blocks in app-shell (unsaved edits), file-tree (drop move), editor-pane (invalid JSON, with its extra "Go to error" action), file-ops (delete), trash-sheet (empty), history-sheet (restore) | merged into components/common/confirm-dialog.tsx (ConfirmDialog) | Six copies of the same AlertDialog tree. Titles, descriptions, button labels and variants are passed through unchanged; the DOM is the same (headless snapshot) | those six files | FR-OPS-04, -06, -07, FR-EDITOR-07, -08, NFR-A11Y-05 |
| W3 | components/tooltip-button.tsx (file) | moved to components/common/tooltip-button.tsx, gains `tip` and `trigger` (DropdownMenuTrigger / DialogTrigger) | Shared component. The 8 Tooltip + menu-trigger blocks (Theme, Reading width, File actions, Sort, Filter, Folder settings, Hidden files, Download PDF) and the zoom label now use it. No shim: every importer was updated | file-header, file-tree, root-switcher, hidden-files-button, pdf-menu, zoomable-svg, editor-pane, toc, search-dialog | FR-KEYS-04, FR-UI-*, NFR-A11Y-08 |
| W3 | hand-wrapped Tooltip/TooltipTrigger around the wrap Toggle, Done / Edit and the live dot | merged into components/common/with-tooltip.tsx (WithTooltip) | Three copies; TooltipButton uses it too | editor-pane (wrap Toggle), file-header (Done / Edit, live dot) | NFR-A11Y-08 |
| W3 | window keydown / custom-event effects (app-shell ×3 plus beforeunload, file-tree, editor-pane ×2, code-editor, code-outline, change-banner, find-controller, root-switcher) | merged into hooks/use-window-event.ts (useWindowEvent) and hooks/use-hotkey.ts (useHotkey) | Same listener, options and subscribe / unsubscribe timing (a new listener re-subscribes, as the effect did). Left: basket-targets (its keydown shares a cleanup with a rAF), the scroll / resize / print listeners in code-viewer, data-table and basket-targets (several listeners per effect over shared state), use-route, use-change-tracker, git-context | those files | FR-KEYS-01…03, FR-EDITOR-04, -08, -11, FR-FIND-09, NFR-REL-09 |
| W3 | app-shell and file-tree dragover/dragleave/drop handlers and the "Drop to upload" overlay | merged into hooks/use-file-drop.ts (useFileDrop) and components/common/drop-overlay.tsx (DropOverlay) | Two copies of the same accept / preventDefault / leave-unless-into-a-child logic; the overlay frame was written out in app-shell | app-shell, file-tree | FR-OPS-05, FR-TREE-13 |
| W3 | copy-then-toast in file-header, file-ops, file-tree, editor-pane, basket-menu, basket-targets; markdown-viewer's copied flag | merged into lib/util/clipboard.ts (copyWithToast) and hooks/use-copied.ts (useCopied, COPIED_FEEDBACK_MS) | Same messages. Left: zoomable-svg copySvg (its own success and error text, the error's description, no textarea fallback) | those files | FR-OPS-01, FR-REVIEW-* |
| W3 | zoomable-svg and pdf-menu object-URL downloads | merged into lib/util/download.ts (saveBlob, BLOB_URL_REVOKE_MS) | The 10 s and 30 s revoke delays stay separate (R5, Q5): pdf-menu passes its own | zoomable-svg, pdf-menu | FR-PRINT-*, FR-VIEW-MMD-* |
| W3 | components/viewers/common.tsx: useAsync, AsyncState, `export { errorMessage }` | moved to hooks/use-async.ts; the re-export removed | A hook, not a viewer component. Every importer now imports the hook, and errorMessage from @/lib/api | app-shell and the seven viewers | FR-UI-20, FR-VIEW-* |
| W3 | inline `e instanceof ApiError && e.status === …` checks and the 403 / 404 title choice in app-shell and blame-view | merged into lib/api/errors.ts (errorStatus, errorTitle, hasStatus) | Same titles and statuses. Left: whats-new and changes-context (a non-ApiError must still be rethrown / treated apart from status 0), git-context (message, not status) | app-shell, blame-view, code-viewer, json-viewer, editor-pane, file-ops, trash-sheet | FR-UI-20, FR-GIT-* |
| W3 | ~20 hand-rolled `n === 1 ? "" : "s"` plurals | merged into lib/files/format.ts (pluralSuffix; plural built on it) | Same strings. `r.count ?? 0` keeps "s" for a missing count, as `undefined === 1` did | the 15 files that import pluralSuffix | FR-UI-*, FR-VIEW-* |
| W3 | toc.tsx:wordLabel | removed; calls plural directly | One-line wrapper | toc | FR-VIEW-MD-07 |
| W3 | repeated copy ("Could not copy to clipboard", "Path copied", "Could not save", "Saving...", "Loading...", "the root folder", "Undo", "Open") | merged into lib/messages/common.ts (COMMON_MESSAGES) | Named once, values unchanged | 14 components, clipboard.ts | FR-OPS-*, FR-EDITOR-* |
| W3 | five in-app link click handlers (file-tree, folder-view ×2, whats-new, markdown-viewer) | merged into components/common/app-link.tsx (AppLink, isPlainClick) | Same href and modifier-click rule; href is still rendered first | those files | FR-UI-*, FR-VIEW-MD-* |
| W3 | padding wrappers, Retry lines, skeleton stacks | merged into components/common/page-body.tsx (PageBody), inline-error.tsx (InlineError), states.tsx (SkeletonStack) | Same classes and DOM | blame-view, change-banner, hidden-files-dialog, app-shell, editor-pane, history-sheet, trash-sheet, whats-new | FR-UI-20, FR-HIDDEN-* |
| W3 | code-editor.tsx: the find keydown / menu effect | replaced by one lazily made, stable handler pair passed to useHotkey (capture) and useWindowEvent | Same listeners, same identity across renders; the file is back under its size baseline | code-editor | FR-EDITOR-11 |
| W3 | code-viewer.tsx: two print handlers | merged into one | Identical bodies | code-viewer | FR-PRINT-* |
| W3 | test/outline/css.test.ts "preprocess is linear" | hardened | It failed at load average 45. It now counts the scanner's steps (exactly 8x for 8x the input) and re-measures the time growth up to five times, keeping the best; the bound (24x between 8x and 64x) is unchanged | — | NFR-LIMIT-WEB-18 (outline) |

**Verification (W3).**
- **Behaviour parity:** a headless Chrome script (playwright-core) drove the before (0834109) and after
  builds on the same fixture folder and compared the normalized outerHTML (radix ids and popper styles
  masked) of: the header, tree and main area; the Theme, Reading width, File actions, Sort, Folder
  settings and Hidden files menus; the Copy path tooltip; search by `/` and by Cmd/Ctrl+K; What's new
  by `w`; the Delete confirm, the Rename dialog and the Trash sheet; Cmd+I into the editor; the invalid
  JSON dialog after Cmd+S (title, line / column, Go to error, Save anyway). All identical apart from
  relative times ("just now" / "1m ago"). aria-* attributes removed from call sites are all rendered
  by TooltipButton (label → aria-label); role, sr-only, autoFocus and tabIndex counts are unchanged.
- **Linearity test proven live:** an injected quadratic scan (`lastIndexOf` back to 0 every 1024
  steps) fails the timing check (55.6x); injected rescans fail the step check (46.7x the steps).
  24 concurrent copies of the test (10 cores) all passed.
- **FR/NFR checked:** FR-OPS-*, FR-EDITOR-07, FR-KEYS-*, FR-UI-*; NFR-A11Y-02, -04, -05, -08 (live
  regions, roles, focus return and tooltips are unchanged in the snapshots). Code columns updated where
  a named handler became a useHotkey / useWindowEvent call (FR-VIEW-MD-07, FR-EDITOR-04, -08, -11,
  FR-FIND-09, FR-KEYS-01…04, NFR-REL-09) and where the shared dialog or error helper now holds the
  behaviour (FR-EDITOR-07, FR-OPS-04, -06, -07, FR-UI-20).
- **Checks:** pytest 462 passed; check-ruff within its baseline; check-sizes passes with the baseline
  shrunk (12 entries lower, none higher); check-test-imports ok (197 files); web 357/357 tests, lint
  159 warnings (limit 177), typegen, tsc and build pass; desktop 27/27 tests, typecheck passes.
- **Bundle** (`PHASES=bundle`, ports 9400 / 9410, alternating before / after, two pairs on the final
  build; the numbers are deterministic): static JS 9,139,245 → 9,136,932 B (−2,313), first-load JS
  2,150,313 → 2,148,139 B (−2,174, 22 files both), CSS 158,047 B both, 167 files both. An earlier
  after-build carried +18 B of CSS: Tailwind scans the tests, and the word "grow" in a new assertion
  message made a `.grow` rule; the message was reworded and the CSS is byte-identical again.

## S6

The last server phase. `config.py` (333 lines), `app.py` (279) and `roots.py` (375, the last server
size-baseline entry) are packages or split modules now, and every old-path shim is gone. Nothing in the
server, tests, scripts, desktop, packaging, workflows or docs imports `deltadeck.app`, `deltadeck.paths`,
`deltadeck.store`, `deltadeck.reconcile`, `deltadeck.hidden`, `deltadeck.recovery`, `deltadeck.http_common`,
`deltadeck.errors`, `deltadeck.fsops`, `deltadeck.events`, `deltadeck.file_routes` or `deltadeck.config` /
`deltadeck.roots` as modules (grep over the repo; the only hits left are bench fixture text and the
`"deltadeck.store"` logger name, which stays). The top level of the package is `__init__`, `__main__` and
`cli`. `cli.self_check` imports `api.app`; `pyproject.toml` (`deltadeck.cli:main`), `__main__.py`,
`hatch_build.py` and `build-server.sh` (`--collect-submodules deltadeck`) name no moved module.

- **config/**: `defaults` (HOST, ports, deny / ignore lists, limits), `locations` (PKG_DIR, REPO_DIR,
  `in_source_checkout`, `find_ui_dir`, `default_data_dir`, DEFAULT_UI_DIR, DEFAULT_DATA_DIR), `env`
  (prefixes, `env_var`, `split_env`, `truthy`, `float_env`), `settings` (Settings, ConfigError), `cli_args`
  (`build_parser`, `settings_from_args`) and `state` (`load_state`, `save_state`). `locations.PKG_DIR` is
  `Path(deltadeck.__file__).resolve().parent`, not the module's own folder, so the UI and data dirs do
  not move; `test_locations_anchor_on_the_package_root` pins it. The barrel keeps the names the tests
  import; the server imports the submodules.
- **api/** (app factory): `services` (`build_services` in dependency order, `Services`, `ChangeFeed`,
  `make_pdf_renderer`, `search_index_dir`), `lifespan` (`make_lifespan`), `core_routes` (config, tree,
  hidden, search, complete), `config_payload` (`config_payload`, `find_repo_prefix`), `ui` (`mount_ui`) and
  `app` (`create_app`: app state, route order and middleware stack unchanged). `events.py` and
  `file_routes.py` moved into api/; `fsops.py` into fs/.
- **roots/**: `constants`, `picker` (osascript / zenity, `default_picker`, PickerError), `inner` (Inner),
  `switcher` (RootSwitcher), `control_routes` (`build_control` and its route groups) and `models` (PathBody).

| Phase | What (old path:symbol) | Action (removed / merged into / shim) | Why (which of the 4 questions) | Dependents updated | FR/NFR checked |
|---|---|---|---|---|---|
| S6 | `http_common.py`, `errors.py` (S3 shims) | removed | No importer left (grep); the names live in api/ and core/errors | — | FR-API-*, NFR-SEC-* |
| S6 | `fsops.py`, `events.py`, `file_routes.py` | moved to `fs/fsops.py`, `api/events.py`, `api/file_routes.py`; no shim | fsops is the fs layer; events and file routes are a root app's HTTP routes | edit/editor, edit/ops, edit/recovery/trash, edit/recovery_ops, app | FR-API-*, FR-EDIT-*, FR-LIVE-* |
| S6 | `config.py` (whole module) | split into `config/{defaults,locations,env,settings,cli_args,state}.py`; barrel `config/__init__` | Six concerns in one 333-line file. `_PKG_DIR` / `_REPO_DIR` became `locations.PKG_DIR` / `REPO_DIR`, anchored on the package root (packaging risk row) | cli, app, api.file_routes, edit.editor, edit.routes, fs.guard, git.link, pdf.chrome, search.constants, roots; tests that imported `canonical_path` from config now import it from fs.pathnames, where it is defined | FR-CLI-01…06, NFR-COMPAT-12, -13, NFR-SEC-01, -08, -14 |
| S6 | `app.py` (whole module) | split into `api/{services,lifespan,core_routes,config_payload,ui,app}.py`; no shim | `create_app` was 160 lines of wiring. Route registration order, app.state keys, middleware order and the lifespan's startup / shutdown order are the same | cli.self_check, roots, 13 test files, bench driver (it opens `server/deltadeck/api/app.py` in the repo scenario) | FR-API-*, FR-CLI-07, FR-DESK-PY-09, NFR-REL-10 |
| S6 | `create_app` closures `index_pool`, `index_done`, `on_change`, `index_flush` | merged into `api/services.py` (ChangeFeed: `pool`, `on_change`, `flush`; module-level `_index_done`) | Three closures sharing one executor; one class now. Same thread name, same submit order, same shutdown (`cancel_futures=True`) | app.state.on_change / index_flush point at the feed's methods | FR-SEARCH-*, FR-LIVE-* |
| S6 | the two `FastAPI(title=…, docs_url=None, redoc_url=None, openapi_url=None, telemetry={…})` calls (create_app, RootSwitcher._build_control) | merged into `api/routing.py` (`new_app`) with `api/constants.py` (NO_TELEMETRY) | Identical arguments in two places | api.app, roots.control_routes | FR-API-07 |
| S6 | `roots.py` (whole module) | split into `roots/{constants,picker,inner,switcher,control_routes,models}.py`; barrel exports PickerError, RootSwitcher | 375 lines, the last server size-baseline entry | cli, desktop.picker (imports `roots.picker`), api.paths comment, tests/roots/test_picker (`_run_dialog` from roots.picker) | FR-UI-* (roots), FR-CLI-06, FR-DESK-PY-05 |
| S6 | `RootSwitcher._build_control` and its nested handlers | module-level `control_routes.build_control`, `register_roots_routes`, `register_no_root_routes`, `_switch` | Handlers registered in the same order (roots, seen, hiding, roots 404, no-folder config, 409, UI) | — | FR-UI-* (roots), NFR-SEC-* (RootGate) |
| S6 | `RootSwitcher._save`, `_prune_search`, `_config_extra`, `_picking`; `roots._Inner` | renamed `save`, `prune_search`, `config_extra`, `picking`; `Inner` | The control routes live in another module now and use them; no other caller | control_routes | — |
| S6 | control app `methods=["GET", "HEAD", "POST", "PUT", "DELETE"]` literal | `api.constants.EDIT_METHODS` | Same five methods, already named | — | FR-API-* |
| S6 | conftest patch `app_mod.search_index_dir` | `services_mod.search_index_dir` (R1) | build_services reads it at call time; proven live (a raising stub failed search/test_storage) | conftest | NFR-PERF-IDX-* |
| S6 | ruff baseline `app.py` I001 ×2, `cli.py` I001 ×2, `config.py` UP037 ×2, `file_routes.py` BLE001; size baseline `roots.py` 304 | removed | Files gone or findings fixed (the xlsx catch-all got a `noqa` with its reason) | — | — |
| S6 | plan item "add `deltadeck.tree`, `watch`, `hiding` imports to self_check" | not added | `api.app` imports all three eagerly (through services and lifespan), so the existing `from .api import app` already fails if one is missing; the frozen build's self-check passed | — | FR-CLI-07 |
| S6 (review) | `api/file_routes.py` local `get(path)` wrapper around `read_route(app, path)` | removed; the seven routes use `@read_route(app, …)` (plan §3.1 row) | A one-line alias of the shared helper; same paths, methods and route names (route table compared before / after) | — | FR-READ-01…08 |
| S6 (review) | the `# editing (tier 3, …)` comment copied into `config/locations.py` | removed | It labels the editing defaults, which live in `config/defaults.py` (kept there) | — | — |

**Verification (S6).**
- **Import cycles:** all 150 `deltadeck` modules import alone in a fresh interpreter; `python -X importtime
  -c "import deltadeck.api.app"` is clean.
- **Wheel in a fresh venv** (`uv build --wheel`, Python 3.13 venv in the scratchpad, run outside the repo):
  18 `__init__.py` (root plus 17 subpackages), `deltadeck/ui/index.html` present, no old module in the
  wheel. `deltadeck --self-check` ok. DEFAULT_UI_DIR = `<site-packages>/deltadeck/ui`, DEFAULT_DATA_DIR =
  `~/.local/share/deltadeck` (with and without `XDG_DATA_HOME` unset); with `XDG_DATA_HOME` set, history
  went to `$XDG_DATA_HOME/deltadeck/roots/<key>`. `/api/config`, `/`, `/print` and search 200; `/docs` and
  `/api/nope` 404. No-folder mode (no root): `/api/config` no_root and root_switch_enabled true,
  `/api/tree` 409 "no folder selected", `/api/roots/zz` 404.
- **Source checkout:** `uv run deltadeck --root <dir>` (no `--data-dir`) serves `/` from `web/out` and puts
  history under `<worktree>/.data/roots/<key>`, the same as the 421d795 worktree (`<before>/.data/...`).
  Before and after side by side on the same root and UI dir: headers and bodies of `/api/config`, `/api/tree`,
  `/api/roots`, search, complete, `/api/file`, `/api/hidden`, `/api/nope`, `/docs`, `/openapi.json`,
  `/redoc`, `/print`, `/` identical (tokens and dates masked); POST `/api/roots/switch` without a token 403
  on both.
- **Frozen build:** `npm run build:server` (PyInstaller) ran `--self-check` on the binary: `DELTADECK_SELF_CHECK
  ok … frozen`, 31 MB. The binary served a root (`/api/config`, `/`, search, `/api/roots` 200) with history in
  `$XDG_DATA_HOME/deltadeck/roots/<key>`.
- **FR/NFR:** FR-CLI-*, FR-API-*, FR-DESK-PY-*, FR-DIST-PYPI-*, NFR-COMPAT-01, -12, -13, -15 (versions agree:
  0.2.9 in pyproject, `__init__`, desktop/package.json), NFR-SEC-01, -08, -14, NFR-LIMIT-PROC-*, NFR-REL-10:
  their tests pass, the UNTESTED ones (FR-CLI-07, FR-DIST-PYPI-03, NFR-LIMIT-PROC-04, -05) were checked by
  hand above or by reading cli.py (port 8765, graceful 3 s). Every Code reference in functional.md and
  non-functional.md that names a server file was checked by script: the file exists and each symbol is in
  it (the misses are rows outside S6: test names and bench harness files).
- **Bench** (`scripts/bench/run.sh`, ports 9500+, before = a worktree at 421d795, alternated). Full
  `SKIP_BUILD=1` runs B1, A1, A2, B2 under load 14–19, then a clean `start mem` pair (A3, B3, B4, A4) and a
  clean `lat` pair (B5, A5, A6, B6) under load 4–12. The first full after-runs indexed 3,821 files against
  900: the PyInstaller output of the frozen-build check (`desktop/build/{pyenv,pyinstaller,server}`,
  `desktop/dist`, 3,448 files) sat in the benchmarked worktree and fed the repo-scenario tree, index and
  search numbers. With it deleted the repo indexes 917 files (the 17 new modules). Start: cold repo
  config 323–339 → 330–366 ms, index 1,447–1,458 → 1,476–1,598 ms; warm repo, cold and warm big within ±13%
  in the quiet pair (the one +36% cold-big reading ran at load 12 against 7). Latency medians within
  noise (±17% on 1–3 ms requests); every body size the same except `config-repo` −90 B (the before
  worktree's root path is 67 characters longer), `tree-repo` +2% (17 files) and `git-status-repo` 78 →
  259 B (the uncommitted log file). Server idle footprint 71–77 MB both sides. `web/out/_next/static` is
  byte-identical (S6 touched only two web comments). `S5-after-2min-README` DOM 3,792 → 3,961–3,972: the
  driver now opens `api/app.py`, so the tree expands api/ (23 entries); `S5-mid-navigation` DOM and heap
  swing 5.6k–11.3k nodes across runs on both sides and are noise.

## W4B

File tree split: `components/file-tree.tsx` (877 code lines, baselined) becomes `components/tree/*`,
the state logic moves to `hooks/tree/*`, and the pure filters to `lib/files/tree-filter.ts` (now
unit tested). Only import lines change elsewhere (app-shell).

| File | Holds |
|---|---|
| components/tree/file-tree.tsx | FileTree, FileTreeProps: composition, the reveal-active-file effect, the Files group |
| components/tree/tree-toolbar.tsx | TreeToolbar (root link, switcher slot, name filter), SortMenu |
| components/tree/filter-menu.tsx | FilterMenu (file types, Changes, Show all types) |
| components/tree/clear-history-dialog.tsx | ClearHistoryDialog |
| components/tree/tree-context-menus.tsx | TreeMenu (data-driven MenuAction[]), fileActions, folderActions, FolderMenu, RowMenu |
| components/tree/file-link.tsx | FileLink, prefetchHandlers (hoverTimer) |
| components/tree/dir-item.tsx | TreeCtx, DirItem, DirChildren |
| components/tree/tree-sections.tsx | FileListGroup, WhatsNewEntry, TreeSkeleton, TrashFooter |
| components/tree/classes.ts | ACTIVE_CLASS, DROP_CLASS |
| hooks/tree/use-tree.ts | useTree (moved from hooks/use-tree.ts) |
| hooks/tree/use-tree-feed.ts | useTreeFeed: What's new sources, open state, `w` shortcut |
| hooks/tree/use-tree-filters.ts | useTreeFilters: filtered root, Recently changed, matches, kind counts, changed folders |
| hooks/tree/use-tree-drop.ts | startRowDrag, useTreeDrop (drop target, highlight, dwell expand, move / upload) |
| lib/files/tree-filter.ts | KIND_LABELS, keepFile, countKinds, recentFiles, matchFiles, filterLabel |
| lib/files/constants.ts | FILTER_RESULT_LIMIT, RECENT_FILES_LIMIT, DRAG_EXPAND_DWELL_MS, HOVER_DWELL_MS, TREE_SKELETON_ROWS |
| lib/messages/tree.ts | TREE_MESSAGES (changedSinceViewed, filterFiles) |

The plan's `use-feed-shortcut.ts` became `use-tree-feed.ts`: the shortcut toggles the feed's own open
state, so the sources, the state and the key live together. `filter-menu.tsx` and `tree-sections.tsx`
are extra files that keep `file-tree.tsx` and `tree-toolbar.tsx` well under 250 lines. Shared pieces
reused (from W3): AppLink, ConfirmDialog, TooltipButton, useFileDrop, useHotkey, copyWithToast,
COMMON_MESSAGES, pluralSuffix. SkeletonStack and InlineError were not used: the tree's skeleton is
SidebarMenuSkeleton rows and its error box has no Retry, so either would change the DOM.

| Phase | What (old path:symbol) | Action (removed / merged into / shim) | Why (which of the 4 questions) | Dependents updated | FR/NFR checked |
|---|---|---|---|---|---|
| W4 | components/file-tree.tsx (file) | split into components/tree/*, hooks/tree/*, lib/files/tree-filter.ts; no shim | Components are imported by file (no barrels); the only importer was app-shell | app-shell (import line); size baseline entry removed | FR-TREE-*, FR-UI-22, -29, FR-CHANGES-07, FR-KEYS-01 |
| W4 | hooks/use-tree.ts (file) | moved to hooks/tree/use-tree.ts | Tree hook beside the other tree hooks (plan §2.3) | app-shell (import line) | FR-TREE-17 |
| W4 | file-tree.tsx: FileMenu, FolderMenu, RowMenu | merged into tree-context-menus.tsx (TreeMenu with MenuAction[], fileActions, folderActions) | Three copies of the same ContextMenu frame (label, items, separator + extra). Same labels, order, icons and destructive variant; the item text node is still " Label" | file-link, dir-item, file-tree | FR-TREE-11, -12 |
| W4 | FileLink and DirItem: the ops / hiding / none menu choice (written out twice, with DirItem's SidebarMenuButton written three times) | merged into RowMenu (isDir) and one SidebarMenuButton with `ops && DROP_CLASS`, `draggable` / `onDragStart` only with ops | Same classes (cn drops the null) and attributes (undefined renders nothing) | file-link, dir-item | FR-TREE-07, -09, -11…13 |
| W4 | file-tree.tsx RowMenu: `if (ops) return ops.copyPath(path)` | removed | Dead branch: RowMenu was only rendered with `ops={null}` | — | FR-TREE-12 |
| W4 | FileLink `label` prop | removed | Its one caller passed `f.name`, which is the default | file-tree (matches list) | FR-TREE-05 |
| W4 | file-tree.tsx: the matches and Recently changed groups | merged into tree-sections.tsx (FileListGroup) | Same SidebarGroup / label / menu frame around FileLink rows; label, active rule and hint are parameters | file-tree | FR-TREE-05, -06 |
| W4 | file-tree.tsx: inline 10, 300, 14, 80, 700 | named in lib/files/constants.ts | Named constants per feature (two no-magic-numbers warnings gone) | tree-filter, use-tree-drop, file-link, tree-sections | NFR-LIMIT-WEB-05, FR-TREE-05, -06, -13 |
| W4 | "changed since you last viewed it" (×2), "Filter files" (×3) | merged into lib/messages/tree.ts (TREE_MESSAGES) | Repeated copy, values unchanged | file-link, filter-menu, tree-toolbar, tree-filter | FR-TREE-04, -07 |

**Verification (W4B).**
- **Behaviour parity:** a headless Chrome script (playwright-core) drove the before (421d795) and after
  builds, each on a fresh copy of the same fixture folder (edit mode and `--read-only`), and compared
  the normalized sidebar / menu outerHTML (generated ids and popper styles masked) of: the initial
  tree; the file (nested), folder, Recently changed row and root "Files" context menus; a folder opened
  by click and toggled by Enter; the Sort and Filter menus; a file-type filter and Show all types; the
  name filter ("guide") and Escape clearing it; `w` into What's new and back. Edit mode also ran the
  flows: a row dragged onto a closed folder (data-drop set, folder opened after the 700 ms dwell,
  DRAG_MIME + text/plain set, the "Move notes.txt?" confirm, the move and its toast), an OS file dropped
  on a folder (upload and its toast), Rename... from the menu (dialog text) and Clear history… (confirm
  text). Every snapshot is identical apart from the root folder's own path in the name tooltip; no page
  or console errors either side.
- **FR/NFR checked:** FR-TREE-01…09, -11…17, FR-UI-22, -29, FR-CHANGES-07, FR-KEYS-01; NFR-LIMIT-WEB-05,
  NFR-A11Y-09 (sr-only counts unchanged in the snapshots). Code columns now name the new files and
  symbols; FR-TREE-04, -05, -06 (and -08's filter) gain `files/tree-filter.test.ts` tests.
- **Chunks:** no CodeMirror or mermaid module in the first-load chunks (the only hits are the
  `.cm-editor` class string in the find key handler and the "mermaid" file-kind name, present before
  too). First-load JS 2,148,139 → 2,148,375 B (+236, the app chunk; 22 files both), static JS
  9,136,932 → 9,137,168 B, CSS 158,047 B and 167 files both.
- **Checks:** pytest 462 passed; check-ruff within its baseline; check-sizes passes with the
  file-tree entry removed (15 offenders left); check-test-imports ok (201 files); web 362/362 tests
  (+5), lint 156 warnings (was 159), typegen, tsc and build pass; desktop 27/27 tests, typecheck passes.
- **Bench** (`PHASES="bundle open"`, ports 9550+, before / after / before / after; load average
  10–29): bundle as above, deterministic. Open timings: the only repeated flag is one more
  `/api/content` request on three repo opens (app-shell.tsx, code-viewer.tsx cold, configuration.md
  back). It comes from the benchmarked folder, not the build: the repo server serves each worktree,
  and the after worktree's freshly edited files change Recently changed, so the pointer sweeps over
  different rows and the hover prefetch fetches a different file. Serving the before worktree with the
  after build (`swap1`) gives the before request counts and no flag on repo; the single-run
  `code-viewer.tsx settled` +51% and root2 `diagram.md settled` (+59% even between the two before runs)
  are noise.

## W4C

The Hidden files dialog (`hidden-files-dialog.tsx`, 1003 code lines) split in three layers: pure
builders in `lib/hiding` (tested), one hook for the changes plus one per fetch in `hooks/hiding`, and
presentational pieces in `components/hiding`. The button, the Hide menu item and
`protected-file.tsx` moved beside them (the plan's target tree).

| Phase | What (old path:symbol) | Action (removed / merged into / shim) | Why (which of the 4 questions) | Dependents updated | FR/NFR checked |
|---|---|---|---|---|---|
| W4C | hidden-files-dialog.tsx:TNode, CheckSpec, keysOf, findNode, safeId, rowIcon, plural, kindWord, markStale, ChildList, Body.rowNode / childNodes / builtinNodes / userNodes | moved to lib/hiding/hidden-tree.ts (rowNode, childNodes, builtinNode, userNode over a NodeCtx); icons become a NodeIcon descriptor drawn by RowTree, code names a `code` flag | Can it be nicer: the builders were render closures and untestable; as data they run under node --test. Same keys, labels, hints, titles and callbacks | hidden-files-body, row-tree | FR-HIDDEN-01, -03, -04, -05 |
| W4C | hidden-files-dialog.tsx:Body sections loop, gitState / dotState, userItems, patterns, countPaths | moved to lib/hiding/hidden-sections.ts (buildSections, toggleHeaderState, userItems, listPatterns, countPaths, groupRows) | The two identical git / dot header-state expressions merged into toggleHeaderState | hidden-files-body | FR-HIDDEN-01, -02, -04 |
| W4C | hidden-files-dialog.tsx:PAGE, RELOAD_DEBOUNCE_MS, COUNT_RETRY_MS, COUNT_TRIES, ADD_BATCH; the literals 2000 and 5000 in the notes | moved to lib/hiding/constants.ts (PAGE renamed HIDDEN_PAGE); new HIDDEN_CHILDREN_CAP / HIDDEN_LIST_CAP, pinned to the server's HIDDEN_LIST_MAX / ITEMS_MAX by a test | Named constants per feature; same values | group-section, hidden-files-body, hooks/hiding | NFR-LIMIT-WEB-27, NFR-LIMIT-DUP-08, NFR-LIMIT-HID-01, -08 |
| W4C | hidden-files-dialog.tsx:Body run, stick, setRows, setPatterns, onGitHeader, onDotHeader, combine | moved to hooks/hiding/use-hiding-changes.ts (useHidingChanges); onGitHeader and onDotHeader merged into toggleHeader(group, rows, hideNew) | One hook keeps pending, busy and sticky together. The two header handlers were identical apart from the flag setter and the rows; the merged one sends the same paths (hide: rows shown now without a show choice; show: every row) | hidden-files-body | FR-HIDDEN-02, -06 |
| W4C | hidden-files-dialog.tsx:Body setPending(prune done) in the items fetch | moved to useHidingChanges as a render-phase update when `items` changes | What depends on it: the listing and the prune must land in one render (no flash of the old eye); adjusting state while rendering keeps that, and items only change on a successful fetch, as before | — | FR-HIDDEN-06 |
| W4C | hidden-files-dialog.tsx:Body setRows' two setSticky calls (add, then unstick) | merged into one stick(list, unstick) update | Same order in one updater; they were batched already | — | FR-HIDDEN-04 |
| W4C | hidden-files-dialog.tsx:Body state / items fetches, reload timer; expansion and /api/hidden effect; counts effect | moved to hooks/hiding/use-hiding-items.ts (useHidingItems, useDebouncedReload), use-hidden-children.ts (useHiddenChildren), use-hidden-counts.ts (useHiddenCounts) | Hook-only code lives in hooks/. useAsync was not reused: the listing keeps its rows on a failed refresh and the Retry clears the error at once, which useAsync does not do. Effect order on mount is reload cleanup, settings, listing, children, counts, then the hidden-changed subscription (it was subscribed before children and counts; all run in one commit, so nothing can arrive in between) | hidden-files-body | FR-HIDDEN-03, -04, -06 |
| W4C | hidden-files-dialog.tsx:Check, RowTree, GroupSection, Body footer form, Body | split into components/hiding/hidden-check.tsx (HiddenCheck), row-tree.tsx, group-section.tsx, add-pattern-form.tsx (AddPatternForm, owns its input state), hidden-files-body.tsx (HiddenFilesBody); the dialog shell stays in hidden-files-dialog.tsx | Files ≤ 250 lines; the eye's click and Space share nextVisible (it was written out twice) | hidden-files-button | FR-HIDDEN-01, -03, -05; NFR-A11Y-03 |
| W4C | components/hidden-files-button.tsx, hide-menu.tsx | moved to components/hiding/ | Feature folder. 99 in the badge named BADGE_MAX | app-shell.tsx, file-tree.tsx (one import line each) | FR-TREE-10, FR-HIDDEN-07 |
| W4C | "Could not change the hidden files" (dialog and Hide menu) | merged into lib/messages/hiding.ts (HIDING_MESSAGES.changeFailed), with the dialog's Empty / truncated / nothing-hidden lines | DRY; same strings | hide-menu, hidden-tree, hidden-files-body | FR-HIDDEN-06, -07 |
| W4C (review) | lib/hiding/hidden-tree.ts:plural (copied from the dialog) | removed; builtinNode and userNode use lib/files/format.ts plural | Is it really needed: no, files/format.ts already has `plural(n, word)` with the same output for the words used here ("item", "file", "folder"); the `many` parameter was never passed. Its two asserts went with it (format.test.ts covers plural) | hidden-tree | FR-HIDDEN-01 |
| W4C (review) | components/protected-file.tsx | moved to components/hiding/protected-file.tsx (git mv, no edits) | Feature folder, as the plan's W4 row lists it. Its only importer is app-shell, whose import line sits next to the HiddenFilesButton line this track changes already, so the merge hunk stays one | app-shell.tsx | FR-HIDDEN-08, -09 |
| W4C (review 2) | lib/hiding/hidden-tree.ts: the "Protected" hint, written twice (childNodes, rowHint) | merged into HIDING_MESSAGES.protectedHint | Can it be shorter: one string for both hints; the Protected group title (GROUPS) stays separate, as it is a different label. Same text | hidden-tree | FR-HIDDEN-01, -08 |
| W4C | scripts/size-baseline.json: hidden-files-dialog.tsx (1003) | removed | The largest new file is lib/hiding/hidden-tree.ts (under 250 code lines) | — | NFR-SIZE-* |

**Verification (W4C).**
- **Behaviour parity (QA):** a headless Chrome script (playwright-core) drove the before (421d795) and
  after builds, each on a fresh copy of one fixture folder (Built-in with a 4-folder `__pycache__`
  sub-group, dotfiles, git-ignored files, a `.env`) and a fresh data dir, and recorded the dialog's
  normalized outerHTML and the tree after each step: open; show then hide a dotfile; add `*.tmp`,
  then remove it with its eye; a rejected pattern (`../x`); the Dotfiles, Git-ignored and Built-in
  header eyes on and off; keys in the Built-in tree (Right expands, Down, End, Home, Space twice,
  Left); the listing failing on open (Retry shown) and Retry loading it; focus back on the eye button
  after Escape; right-click Hide on a tree row (toast "Hidden a.md" with Undo) and Undo. All 39
  recorded values are identical, no page errors.
- **FR/NFR checked:** FR-HIDDEN-01…07, FR-TREE-10, NFR-A11Y-03, NFR-LIMIT-WEB-27, NFR-LIMIT-DUP-08,
  NFR-LIMIT-HID-01, -08. Code columns moved to the new files and symbols; FR-HIDDEN-03 now names the
  tree-data tests (the key handling stays manual) and stays in Coverage gaps.
- **Checks:** pytest 462 passed; check-ruff within its baseline; check-sizes passes (baseline entry
  removed); check-test-imports ok (204 files); web 377/377 tests (20 new), lint 153 warnings (was
  159), typegen, tsc and build pass; desktop 27/27 tests, typecheck passes.
- **Bundle** (`PHASES=bundle`, ports 9700+, alternating before / after, two pairs; the numbers are
  deterministic): static JS 9,136,932 → 9,138,196 B (+1,264), first-load JS 2,148,139 → 2,149,403 B
  (+1,264, 22 files both), CSS 158,047 B both, 167 files both. The dialog is in the first load (the
  sidebar's eye imports it); the growth is module overhead of the split. No CodeMirror or mermaid
  module is in a first-load chunk, before or after.

## W4D

Editor track: `components/edit` renamed to `components/editor` (Q5), the CodeMirror data moved to
`lib/editor` (imported only from the lazy editor chunk), EditorPane's state split into
`hooks/editor/*`, and file-ops, the Trash sheet and the history sheet split into smaller components.
Shared pieces reused: ConfirmDialog, WithTooltip, TooltipButton, SkeletonStack, useHotkey,
useWindowEvent, copyWithToast, COMMON_MESSAGES, pluralSuffix, useReturnFocus, ViewerError.

| Phase | What (old path:symbol) | Action (removed / merged into / shim) | Why (which of the 4 questions) | Dependents updated | FR/NFR checked |
|---|---|---|---|---|---|
| W4D | components/edit/ (folder) | moved to components/editor/ (no shim) | Approved rename (Q5). Importers are app-shell, file-tree and file-header (import lines only) | app-shell, file-tree, file-header, lib/edit/complete.ts (comment), size baseline, FR/NFR rows | FR-EDITOR-*, FR-OPS-* |
| W4D | code-editor.tsx: langExtension, baseTheme, githubLight / githubDark / dracula / darkPlus / lightPlus, PALETTES, themeExtension | moved to lib/editor/languages.ts, base-theme.ts, highlight-styles.ts | CodeMirror data, not UI. Byte-identical bodies (diffed against 421d795). Imported only by code-editor, so it stays in the lazy chunk | code-editor | FR-EDITOR-02, FR-UI-12 |
| W4D | code-editor.tsx: the EditorState extension list (basic setup, Mod-s / Escape keymap, default keymaps, update listener, paste / drop / scroll handlers) | moved to lib/editor/setup.ts (basicSetup, editorKeymap, editorEvents, EditorCallbacks) | Same extensions in the same order (precedence unchanged); callbacks are read at event time as before. The two copies of the scroll-fraction formula become scrollFractionOf | code-editor, lib/editor/handle.ts | FR-EDITOR-02, -04, -08, -12 |
| W4D | code-editor.tsx: CodeEditorHandle and its useImperativeHandle body (incl. the insertAt paragraph logic) | moved to lib/editor/handle.ts (CodeEditorHandle, createEditorHandle, blockInsert) | Same behaviour; insertAt's paragraph placement is a named helper. The pane imports the type only | code-editor, editor-pane, hooks/editor/* (type) | FR-EDITOR-12 |
| W4D | code-editor.tsx: the find keydown / menu handler pair | moved to hooks/editor/use-editor-global-keys.ts (useEditorGlobalKeys) | Same lazily made stable pair, same useHotkey (capture) / useWindowEvent calls, at the same point in the effect order | code-editor | FR-EDITOR-11, FR-DESK-NAV-02 |
| W4D | components/edit/completions.ts (file) | moved to lib/editor/completions.ts; the literals 3, 64, 20, -1 / -2 named in lib/editor/constants.ts | CodeMirror completion sources, not a component. Values unchanged | code-editor | FR-EDITOR-10 |
| W4D | editor-pane.tsx: onFiles and the uploading flag | moved to hooks/editor/use-editor-image-drop.ts (useEditorImageDrop) | Independent of the save / disk state | editor-pane | FR-EDITOR-12 |
| W4D | editor-pane.tsx: dirty, dirtyRef, cleanDocRef, updateDirty, markClean; the document-vs-clean comparison repeated in checkDisk and doSave | moved to hooks/editor/use-editor-dirty.ts (useEditorDirty, hasEdits) | The unsaved-changes guard in one place; the three comparisons become hasEdits() | editor-pane, use-disk-sync, use-editor-save | FR-EDITOR-05, -06, FR-OPS-04 |
| W4D | editor-pane.tsx: load effect, base / path / size / missing refs, live-text timer, savingRef / saveGenRef / ownShasRef / pendingCheckRef | moved to hooks/editor/use-editor-session.ts (useEditorSession); the four save refs become one SaveTracker object | Save and disk sync both read the save bookkeeping, so it lives with the session. Effect order (ref sync, load, timer cleanup) unchanged. setMissing now also sets missingRef, which every call site did by hand | editor-pane | FR-EDITOR-03…06 |
| W4D | editor-pane.tsx: replaceWith, adoptIfEqual, checkDisk, checkDiskRef | moved to hooks/editor/use-disk-sync.ts (useDiskSync, adopt) | The "new base, not missing, no conflict, clean" steps shared by replaceWith, adoptIfEqual and a successful save become adopt() | editor-pane, use-editor-save | FR-EDITOR-05, -06 |
| W4D | editor-pane.tsx: doSave, inflightRef, doSaveRef, jsonDialog, the Saved toast | moved to hooks/editor/use-editor-save.ts (useEditorSave, savedToast) | Same order of checks, 409 handling and finally block. The three `loadEditable(path, undefined, maxBytes, secret)` calls become session.readDisk() | editor-pane | FR-EDITOR-04, -05, -07 |
| W4D | editor-pane.tsx: overwrite, reloadTheirs, copyMine | moved to hooks/editor/use-conflict-actions.ts (useConflictActions) | Banner choices only | editor-pane | FR-EDITOR-05 |
| W4D | editor-pane.tsx: the Cmd/Ctrl+S and Esc useHotkey calls | moved to hooks/editor/use-editor-keys.ts (useEditorKeys, ESC_OWNERS) | Same handlers (selector string identical), same order after the imperative handle | editor-pane | FR-EDITOR-04, -08 |
| W4D | editor-pane.tsx: mode / wrap state and setters | moved to hooks/editor/use-editor-prefs.ts (useEditorPrefs, EditorMode) | Same keys and defaults | editor-pane, editor-toolbar | FR-EDITOR-03 |
| W4D | editor-pane.tsx: toolbar, JSON status, protected notice, missing and conflict banners, preview, invalid-JSON dialog markup | moved to components/editor/{editor-toolbar,json-status,editor-banners,editor-preview,json-error-dialog}.tsx | Same DOM (headless snapshots identical). showDiff stays in the pane so a hidden diff stays hidden for the next conflict, as before; useRoute moved into EditorPreview with the markdown link handlers | editor-pane | FR-EDITOR-03, -05…07, -15, FR-HIDDEN-10, NFR-A11Y-02, -04 |
| W4D | components/edit/file-ops.tsx (file) | split into components/editor/file-ops/{file-ops-provider,name-dialog,move-dialog}.tsx and hooks/editor/use-file-ops-actions.ts (doMove, doUpload, doRemove, submitName) | 486 lines. The three useReturnFocus calls stay in the provider in their old order; NameState / MoveState / ConfirmState go to hooks/editor/file-ops-types.ts | app-shell (import path) | FR-OPS-02…05, FR-TREE-13 |
| W4D | file-ops.tsx: nameError `return target === nameState.path ? null : null` | replaced by `return null` | Both branches were null (the case-only rename comment is kept) | name-dialog | FR-OPS-02 |
| W4D | trash-sheet.tsx: the Restore to... dialog and suggestAlt | moved to components/editor/restore-dialog.tsx (RestoreDialog) and lib/edit/file-ops-plan.ts (restoredName, built on stemSplit) | restoredName gives the same output and is now tested (edit/file-ops-plan.test.ts) | trash-sheet | FR-OPS-06 |
| W4D | history-sheet.tsx: the versions listbox | moved to components/editor/version-list.tsx (VersionList); "Loading..." reuses COMMON_MESSAGES.loading | Same DOM and text | history-sheet | FR-OPS-07 |
| W4D | literals 300, 250, 10000, 100 in the editor and file operations | named in lib/edit/constants.ts (LIVE_TEXT_DEBOUNCE_MS, DISK_RECHECK_MS, OWN_MOVE_TTL_MS, TRASH_AUDIT_LIMIT) | Values unchanged | use-editor-session, use-disk-sync, use-file-ops-actions, trash-sheet | — |

## W4E

Viewers: every file kind gets a folder under components/viewers/, the pure parts go to alias-free
lib modules (with tests), and hooks go to hooks/viewers/. No viewer file is over 232 code lines
(it was 511). The five viewer entries are gone from the size baseline, and app-shell's entry shrank
from 920 to 897.

| Phase | What (old path:symbol) | Action (removed / merged into / shim) | Why (which of the 4 questions) | Dependents updated | FR/NFR checked |
|---|---|---|---|---|---|
| W4e | viewers/text-viewer.tsx: Seg, toSeg, mergeSegments, computeGaps, MAX_CHUNK | moved to lib/markdown/text-segments.ts (plan path), plus a Gap type | Pure, with two importers (text viewer, protected-file). Now unit tested (merge by bytes, multi-byte tails, gaps) | protected-file.tsx, hooks/viewers/use-text-segments.ts | FR-VIEW-TEXT-01, NFR-LIMIT-WEB-10, NFR-LIMIT-DUP-10 |
| W4e | viewers/text-viewer.tsx: TextViewer state, reload effect, #L fetch and scroll, loadRange, loadChangeAt | moved to hooks/viewers/use-text-segments.ts (useTextSegments), called first in TextViewer | These effects were already contiguous and first, so their order is the same. Reload budget `16 * MAX_CHUNK` is now RELOAD_REFETCH_MAX | text/text-viewer.tsx | FR-VIEW-TEXT-01, -02 |
| W4e | viewers/text-viewer.tsx: SegMarks, OpenRunsCtx, RemovedLines, SegmentView, the gap bar JSX | split into text/removed-lines.tsx, text/segment-view.tsx, text/gap-controls.tsx (GapControls); CHUNK, AUTO_CHANGE_LOADS, FIND_TEXT_MAX and the 5-line title cap go to text/constants.ts | The gap bar is now its own component, keyed as before. "Load 256 KB below/above" is built as one string from formatBytes(CHUNK), which gives the same text | text-viewer | FR-VIEW-TEXT-01…04, FR-FIND-04 |
| W4e | viewers/code-viewer.tsx: LineView, isChangeUi, fillLine, emptyLine, lineIndexOf, columnIn, selectedSource | moved to lib/highlight/code-lines-dom.ts (plan path) | DOM helpers with no React. Alias-free | code/code-lines.tsx, hooks/viewers/use-code-lines.ts | FR-VIEW-CODE-02, -04 |
| W4e | viewers/code-viewer.tsx: CodeLines find source + findText effect; marksRef + document copy effect | moved to hooks/viewers/use-code-lines.ts (useCodeLinesFind, useCodeLinesCopy), called where the effects were | This keeps the effect order. The copy effect's deps gain `ref, view`, which are stable ref objects (lint), so the subscription timing is unchanged | code-lines | FR-FIND-04, FR-VIEW-CODE-04 |
| W4e | viewers/code-viewer.tsx (file); components/code-outline.tsx | split into code/code-lines.tsx (CodeLines) and code/code-viewer.tsx (CodeViewer); outline moved to code/code-outline.tsx | Feature folder. Callers of CodeLines (json, mermaid viewers) import it from code-lines | json-viewer, mermaid-viewer, registry | FR-VIEW-CODE-*, FR-VIEW-OUT-01 |
| W4e | code-outline.tsx: KIND_BADGE | moved to lib/outline/constants.ts (SYMBOL_KIND_BADGE, type-only import of SymbolKind) | Left for this track by W2e | code-outline | FR-VIEW-OUT-01 |
| W4e | viewers/markdown-viewer.tsx: HastLike, hastText, changeAttrs, codeLang | moved to lib/markdown/hast.ts (plan's markdown/hast.ts), with tests | Pure node readers | markdown-components | FR-VIEW-MD-06, -09 |
| W4e | viewers/markdown-viewer.tsx: CodeBlock, MdImage, markdownComponents, ARTICLE_CLASS, MarkdownMarkup | split into markdown/code-block.tsx, markdown/md-image.tsx, markdown/markdown-components.tsx | The plan's separate markdown-markup.tsx is not made. ARTICLE_CLASS and MarkdownMarkup stay beside markdownComponents: the editor preview, the print page and the docx viewer import them together, and a second import line would have grown editor-pane past its size baseline. CodeBlock's 400 and tab-as-4 become CODE_COLS_MAX and TAB_AS_SPACES | editor-pane, print-document, docx-viewer | FR-VIEW-MD-01…09, NFR-SEC-19 |
| W4e | viewers/mermaid-viewer.tsx: loadMermaid, MERMAID_FENCE, preloadMermaidFor, rendered, renderMermaid, queue, counter, unquote, diagramTitle | moved to lib/diagrams/mermaid-render.ts (plan path); `rendered.get` from the component becomes cachedRender(key) | Module singletons (mermaid promise, render queue, LRU) still exist once (R3). `import("mermaid")` is still dynamic. diagramTitle is now tested. The 40 / 8e6 cache sizes are in lib/diagrams/constants.ts | diagrams/mermaid-diagram.tsx, markdown-viewer (preload) | FR-UI-31, FR-VIEW-MMD-01, -02, NFR-MEM-CAP-03 |
| W4e | viewers/mermaid-viewer.tsx (file) | split into diagrams/mermaid-diagram.tsx (MermaidDiagram) and diagrams/mermaid-viewer.tsx (MermaidViewer) | The inline diagram is used by the markdown components, the print page and the editor preview. The .mmd viewer is only used by the registry | print-document, editor-pane, markdown-components | FR-VIEW-MMD-01, FR-VIEW-MD-06 |
| W4e | components/zoomable-svg.tsx: svgNaturalSize, EXPORT_BG, diagramBackground, standaloneSvg, svgToPng, pngScale | moved to lib/diagrams/svg-export.ts (plan path); the canvas limits (0.05, 2, 16384, 1.2e8) and the 64 px probe become named constants | Pure or DOM-only. svgNaturalSize and pngScale are now tested. pngScale's formula is unchanged | preview-pane, mermaid-diagram | FR-VIEW-SVG-02 |
| W4e | components/zoomable-svg.tsx: PreviewItem, previews, previewsChanged, registerPreview, subscribePreviews, getPreviewVersion, previewSiblings | moved to lib/diagrams/diagram-preview-store.ts (plan path) | One registry per page (R3) | mermaid-diagram, diagram-preview-dialog | FR-VIEW-SVG-02 |
| W4e | components/zoomable-svg.tsx: ZoomControls, ZoomContent, ZoomableSvg, DiagramPreviewDialog, PreviewBody, PreviewPane | split into diagrams/zoom-controls.tsx, zoomable-svg.tsx, diagram-preview-dialog.tsx, preview-pane.tsx | PreviewPane is its own file (the plan listed it inside the dialog) to keep both files small. The key pan steps are now KEY_PAN_STEP / KEY_PAN_STEP_FAST. copySvg keeps its own toast text (as W3 left it) | mermaid-diagram | FR-VIEW-SVG-01, -02 |
| W4e | viewers/data-table.tsx: OVERSCAN, ROW_HEIGHT, MAX_COL, MIN_COL, CELL_PAD, SORT_ICON, columnWidths, and the inline 120 / 200 / 1000 / 0.5 | moved to lib/layout/table-layout.ts (plan path) as named constants, plus columnLabel | The "Column n" label was written three times | data-table, use-table-find | FR-VIEW-CSV-04, NFR-LIMIT-WEB-29 |
| W4e | viewers/data-table.tsx: the find source and its effect; the select-all keydown / selection / copy handling | moved to hooks/viewers/use-table-find.ts and use-table-copy.ts, called where the code was | This keeps the effect order (the copy effect was last). The copy effect's deps gain the stable `ref` | data-table | FR-FIND-06, FR-VIEW-CSV-05 |
| W4e | viewers/table-pager.tsx: tablePage; usePageOffset, usePageFollowUp | tablePage moved to lib/layout/table-pager.ts (type import of TablePageResponse); the hooks moved to hooks/viewers/use-table-page.ts | A file that only holds hooks belongs in hooks/ | csv-viewer, xlsx-viewer | FR-VIEW-CSV-02, FR-VIEW-XLSX-01 |
| W4e | viewers/json-viewer.tsx: Json, PAGE, ExpandCtx, Primitive, JsonNode | split into json/json-node.tsx | Tree node apart from the viewer | json-viewer | FR-VIEW-JSON-01, NFR-LIMIT-WEB-30 |
| W4e | viewers/{docx,image,pdf,binary}-viewer.tsx, csv/xlsx viewers | moved to viewers/<kind>/ (csv and xlsx to table/) | Feature folders; no code change | registry, print-document | FR-VIEW-DOCX/PDF/IMG/BIN-01 |
| W4e | app-shell.tsx: VIEWERS and its 11 viewer imports | moved to viewers/registry.ts (VIEWERS, FALLBACK_VIEWER) | The plan asked for a "lazy" viewer map. It stays eager: React.lazy would show a Suspense fallback on the first open of each kind and add a chunk round-trip to open latency (R7). mermaid, Shiki and CodeMirror are already lazy inside the viewers. A `viewerFor(kind)` function was tried and removed: the React compiler lint flags a component returned by a call during render | app-shell | FR-UI-21 |
| W4e | viewers/common.tsx | stays in viewers/ (skeleton widths named) | Viewer-only (ViewerError/ViewerLoading/NO_FIND_*). Moving it to common/ would touch four files in other tracks for no gain | — | FR-UI-20 |

- **Behaviour:** the moved code is verbatim apart from named constants and the "Load 256 KB
  below / above" label, now `Load ${formatBytes(CHUNK)} …`, which renders the same text. Effects
  keep their order in every split component (the hooks are called where their effects were; the
  copy effects' deps gain only stable refs). A headless check served one fixture folder (markdown
  with code, mermaid, table and blocked images; .mmd; JSON tree / source / invalid / minified; CSV
  sorted; a 3 MB log with Load above and `#L20000`; code with `#L300`; a 400 KB .py on the text
  fallback; text; binary; the diagram preview with +, arrow and Esc) with the before and the after
  build: body HTML, aria snapshot and focused element are identical in all 24 states once relative
  times and mermaid render ids are masked. The bench's steady +1 DOM node (and +10 once a file is
  open) is in `<head>`: one more first-load chunk script and lazily loaded chunk scripts.
- **Lazy chunks:** no mermaid or CodeMirror module in the first-load chunks, before or after
  (checked for mermaidAPI, flowchart-v2, cm-content, EditorView, lezer, dagre, cytoscape; the
  `cm-editor` class string and mermaid's config keys in mermaid-render.ts were there before too).
  Turbopack splits the main code into one more first-load file (22 → 23); first-load JS
  2,148,139 → 2,147,257 B (−882), static JS 9,136,932 → 9,129,290 B, CSS 158,047 B both.
- **Checks:** pytest 462 passed; check-ruff within its baseline; check-sizes passes with the five
  viewer entries removed and app-shell lowered to 897 (11 offenders); check-test-imports ok (207
  files); web 367/367 tests (+11: text-segments, hast, svg-export, mermaid-render); lint 108
  warnings; typegen, tsc and build pass; desktop 27/27, typecheck passes.
- **Bench** (`PHASES="bundle open code mem"`, ports 9700+, before / after twice, then `open` alone
  twice more; loaded machine): memory, heap, code-view and bundle metrics within ±3% (S5
  mid-navigation renderer varies 241–299 MB on both sides). Open timings: the first pair's flags
  (docx warm text +25%, rapid10 +26%, configuration.md warm +20%) reverse or vanish in the
  open-only runs. root2 `readers.py` cold settled stayed +18 ms over four pairs, so it was re-run
  alone against root2 three times each way: quiet 100 / 100 / 121 ms before, 102 / 106 / 99 ms after,
  colour 71–74 ms both: noise. The open plan's code file is now code-lines.tsx (the file CodeLines
  moved to), so the repo code-file rows compare different files.

## W4F

Track (f) of W4: changes, TOC, print, review basket and search. Components moved into feature folders
(`components/{changes,outline,print,review,search}`), hook-only code into `hooks/` and
`hooks/changes/`, and the React-free rules into tested `lib/` modules. No user-visible text, aria
attribute, key binding or DOM structure changed; hook calls keep their original order, so effects
run as before (R7).

| Phase | What (old path:symbol) | Action (removed / merged into / shim) | Why (which of the 4 questions) | Dependents updated | FR/NFR checked |
|---|---|---|---|---|---|
| W4f | components/search-dialog.tsx (file) | moved to components/search/search-dialog.tsx; Highlighted → search/highlighted.tsx; debounce, retry, result limit, type chips → search/constants.ts (SEARCH_DEBOUNCE_MS, SEARCH_RETRY_MS, SEARCH_RESULT_LIMIT, TYPE_CHIPS) | Feature folder and named constants; values unchanged. No shim: one importer | app-shell | FR-FIND-09, FR-TREE-09 |
| W4f | components/print-document.tsx (file) | moved to components/print/print-document.tsx; paper sizes, margins, the @page sheet, auto orientation, first-heading scan and figure fit → lib/print/layout.ts (pageCss, prefersLandscape, firstHeading, fitFiguresAfterHeadings) | The geometry needs no React, so it is now unit tested (print/layout.test.ts); the inline mm numbers are named | app/print/page.tsx; comments in globals.css and desktop constants/pdf.ts | FR-PRINT-03, NFR-LIMIT-PDF-03, NFR-LIMIT-DUP-06 |
| W4f | components/toc.tsx (file, 354 lines, baselined) | split into components/outline/{toc,toc-list,filter-box}.tsx (TocPanel, TocInline, TocList, FilterBox), hooks/use-active-heading.ts (useActiveHeading) and lib/outline/toc.ts (TOC_ROWS_STEP, parentsOf, shownRows, activeShownId) | Plan target. The fold / filter / active-row rules are pure and now tested (outline/toc.test.ts); toc.tsx leaves the size baseline | code-outline, markdown-viewer, docx-viewer, print-document | FR-VIEW-TOC-01, FR-VIEW-MD-07, FR-VIEW-OUT-03, NFR-A11Y-* |
| W4f | basket-targets.tsx: targetOf, inView, the button spot (computed twice, in the hover and the scroll paths) | moved to lib/review/targets.ts (targetOf, buttonSpot, inView); the two spot computations merged into buttonSpot; the hide delay and offsets named (HOVER_HIDE_MS, …) | Duplicate code; a tested module (review/targets.test.ts). The W2b note left targets.ts for this track | basket-targets | FR-REVIEW-01 |
| W4f | hooks/use-line-marks.ts, hooks/use-version-diffs.ts, hooks/use-change-tracker.ts | moved to hooks/changes/ as they are | Feature folder for the change hooks | the viewers, app-shell, file-tree, git-context, basket-context, change-banner | FR-CHANGES-*, FR-EDITOR-14 |
| W4f | components/changes/changes-context.tsx (file: useFileChanges plus ChangesContext and FileChangeContext) | removed: useFileChanges → hooks/changes/use-file-changes.ts with FileChangeContext / useFileChange; ChangesContext / useChanges → hooks/changes/use-change-tracker.ts | Each context sits with the hook that makes its value; the file held nothing else. The refetch gap and retry delay join lib/changes/constants.ts (CHANGES_REFETCH_GAP_MS, CHANGES_RETRY_MS), the 0.001 s mtime tolerance uses MTIME_EPSILON_S, the four hand-written base objects share baseOf | all importers of the contexts | FR-CHANGES-01…05, -08, -10 |
| W4f | hooks/use-change-tracker.ts (342 lines, baselined) | split into hooks/changes/seen-sync.ts (useSeenSync: records, server load, `seen` events, resync), pending-viewed.ts (usePendingViewed: version on screen, digest, pagehide / hidden persist, ownSave) and own-writes.ts (useOwnWrites); useChangeTracker composes them | Plan target. Hooks are called in the original order, so the four effects (seenRef sync, root load, pagehide listener, latest ref) keep their order; rename still remaps pending → own writes → records → store. OWN_WRITE_TTL_MS, IN_FLIGHT_MS and ROOT_LENGTH_FALLBACK (4096) move to lib/changes/constants.ts. Leaves the size baseline | — (public ChangeTracker unchanged) | FR-CHANGES-01, -10, FR-EDITOR-14 |
| W4f | components/changes/whats-new.tsx (393 lines, baselined) | split into whats-new-panel.tsx (WhatsNewPanel), feed-row.tsx (FeedRow), hooks/changes/use-changes-source.ts (FeedSource, useChangesSource), hooks/use-visible-rows.ts (useVisibleRows) | Plan target; leaves the size baseline | file-tree, git/uncommitted-source | FR-CHANGES-07, FR-REVIEW-02, NFR-LIMIT-WEB-22 |
| W4f | whats-new.tsx: `CONCURRENCY = 3` | removed; the loader's default FEED_CONCURRENCY (3) applies | Duplicate of the default; FEED_DIFF_TIMEOUT_MS joins lib/changes/constants.ts | use-changes-source | NFR-LIMIT-WEB-22 |
| W4f | change-summary.tsx: summaryDetail, SummaryDetail, lineParts | moved to lib/changes/summary-detail.ts; the "blocks" case reuses the kind-parts builder instead of its own copy of the three parts | Duplicate list (same labels, colours, filter); tested (changes/summary-detail.test.ts). change-summary.tsx keeps SummaryText | change-banner, feed-row | FR-CHANGES-02, -07 |
| W4f | change-banner.tsx: ModeSwitch / BannerMode, jumpToChange | ModeSwitch → components/changes/mode-switch.tsx; jumpToChange → lib/diff/change-nav.ts (the W2b note deferred it here); ms → s uses MS_PER_SECOND | The banner was the only holder; ChangesDiff stays with the banner that opens it | change-banner | FR-CHANGES-02, -03, -12 |
| W4f | basket-context.tsx: basketKind, reviewHunksOf, itemsFor, the item maker | moved to lib/review/file-items.ts | No React; tested (review/file-items.test.ts). The provider, outline lookups and toast stay | basket-context, use-changes-source | FR-REVIEW-02, -05 |
| W4f | not done here: flat.ts SymbolRange / effectiveEnd merge (W2e note) | left in diff/changed-symbols.ts and review/location.ts | Still a behaviour difference: review caps a member's end at its parent's end, changedSymbols does not. Merging needs a product decision, not a refactor | — | — |

**Verification (W4F).**
- **Behaviour parity:** a headless Chrome script (playwright-core, scratchpad `w4f/qa.mjs`) drove the
  before (421d795) and after builds on the same git fixture folder with fresh data dirs, edited three
  files on disk and compared normalized outerHTML / values of: What's new (`w`, summaries), the change
  banner, n / p scroll positions (5 steps), the Since last commit / Since last viewed switch and back,
  Show / Hide changes (hunk count), the TOC panel and a TOC link (scroll, hash, aria-current), the code
  outline (filter, Escape, ArrowLeft fold, arrow-key focus), the basket (`c` copy one, `b`, Add all,
  the Review basket label, panel markup, Copy for AI text), the search dialog (`/`, query, results)
  and three print previews (TOC; letter landscape; plain text: markup and the `__PDF_*` globals). All
  identical apart from the fixture's modified time and commit hash; no console errors on either side.
- **Bundle:** no CodeMirror or mermaid module in the first-load chunks (the only `cm-editor` hit is the
  app's own `closest(".cm-editor")` key guard, present before too). First-load JS 2,148,139 →
  2,148,829 B (+690, 22 files both), static JS +884 B (module wrappers of the new files), CSS
  byte-identical, 167 files both.
- **Open timings** (`PHASES="bundle open"`, ports 9760–9763, before / after alternating, then three
  more open-only pairs): sum of medians 8,719 ms before, 8,539 ms after; the per-metric differences
  go both ways and move in one-frame steps (≈16 ms) on a loaded machine (e.g. cold names.py 31–49 ms
  before, 37–55 ms after; cold update.py the reverse). Request counts identical. Verdict: no regression.
- **Checks:** pytest 462 passed; check-ruff within its baseline; check-sizes passes with
  toc.tsx, whats-new.tsx and use-change-tracker.ts removed from the baseline; check-test-imports ok;
  web 374/374 tests (5 new test files), lint 121 warnings, typegen, tsc and build pass; desktop 27/27
  tests, typecheck passes.

## W4A

Track (a) of W4: the shell, the header, the folder switcher and the folder views. `app-shell.tsx`
(897 lines) and `file-header.tsx` (435) are gone and `scripts/size-baseline.json` is now `{}`.
Components live in `components/{shell,header,roots,folder}`, the Shell's logic in fourteen hooks (eleven files) under
`hooks/shell/` (plus `hooks/roots/`), and the React-free rules in tested `lib/shell/*` modules and
existing `lib/` files. No user-visible text, aria attribute, key binding, storage key or DOM
structure changed.

**Effect order (R7).** Each hook is called where its first effect used to sit, so Shell's effects
still run in this order: change tracker, git state, editor ref sync, path / hash / config ref sync,
warm highlighter, config retry, client tokens, hiding reset, `flushPending`, optimistic prune,
title, navigation guard, beforeunload, forced exit, scroll to top, live events, search keys, file
metadata and its ref syncs, view bump, first-open prefetch, reveal store, command ref, app keys,
menu commands, pending edit. Only two things moved, neither with an effect another reads: the
editor ref sync is its own effect right before the old combined one (nothing runs between them),
and the "changed only" pref subscription now sits with the other sidebar prefs, before the change
tracker. New `useCallback` dependencies are refs and state setters only, so no callback changes
identity more often than before.

| Phase | What (old path:symbol) | Action (removed / merged into / shim) | Why (which of the 4 questions) | Dependents updated | FR/NFR checked |
|---|---|---|---|---|---|
| W4a | components/app-shell.tsx (file, 897 lines, baselined) | removed; split into components/shell/{app-shell (AppShell), shell (Shell), file-view (FileView), main-area (MainArea), editor-slot (EditorSlot, the lazy EditorPane), shell-sidebar (ShellSidebar), unsaved-dialog (UnsavedDialog), layout-provider (LayoutProvider)}.tsx | Plan target. Needed (page.tsx is the only importer, so no shim). DOM unchanged: ShellSidebar and UnsavedDialog return exactly the elements Shell rendered | app/page.tsx | FR-UI-01, -20, -21, FR-TREE-14, FR-HIDDEN-08, FR-CHANGES-11 |
| W4a | app-shell.tsx Shell: config retry and client token effects | hooks/shell/use-config-clients.ts (useConfigClients) | Shell split (R7: same position) | — | FR-UI-01, FR-EDITOR-01 |
| W4a | app-shell.tsx Shell: edit, dirty, refs, unsaved prompt, setDirty, exitEdit, requestExit, resolveUnsaved, the dialog's dismiss | hooks/shell/use-edit-session.ts (useEditSession, begin, dismissUnsaved); the session type → lib/shell/edit-session.ts (EditSession) | "edit session" hook of the plan. begin is the three lines startEdit ran; dismissUnsaved is the dialog's onOpenChange body | shell, live events, file-ops callbacks, start edit | FR-EDITOR-09, -14 |
| W4a | Shell: confirmLeave, onLeave, reloadIntoNewRoot, leavingRef, the title, navigation guard, beforeunload and forced-exit effects | hooks/shell/use-unsaved-guard.ts (useUnsavedGuard) | "unsaved guard" hook; the four effects were consecutive and stay so | shell | FR-EDITOR-09, FR-UI-23, -25, -26, NFR-REL-09 |
| W4a | Shell: hiding reset effect and onHidingEvent; optimistic hides, prune effect, viewTree, root | hooks/shell/use-hiding-sync.ts (useHidingSync, useViewTree) | Two hooks, not one: flushPending's effect sits between them | shell | FR-TREE-18, FR-HIDE-* (client) |
| W4a | Shell: sort / kinds / changed-only prefs and their setters, filter, expanded, auto-expand, onToggle | hooks/shell/use-sidebar-state.ts (useSidebarState, SidebarState); the three prefs and the kinds parser → lib/prefs/sidebar-prefs.ts (sortPref, kindsPref, changedOnlyPref, parseKinds, NO_KINDS) | Sidebar state in one place; parseKinds is now tested (prefs/sidebar-prefs.test.ts). Keys and values unchanged | shell, shell-sidebar | FR-TREE-03, -05, FR-UI-22 |
| W4a | Shell: scroll-to-top effect, onOpen, onOpenGit, onFolder, onSearchSelect | hooks/shell/use-shell-navigation.ts (useShellNavigation); the result routing → lib/shell/search-route.ts (searchRoute, SEARCH_HLL_MAX = 200) | "routing" hook. searchRoute is tested (shell/search-route.test.ts); navigate(path, undefined) equals navigate(path) (default options) | shell | FR-FIND-10, FR-VIEW-MD-08, FR-TREE-15, FR-UI-05, -22 |
| W4a | Shell: onChange, checkRoot, onReconnect, deletedPath, useEvents | hooks/shell/use-live-events.ts (useLiveEvents); which paths to forget and what happened to the open file → lib/shell/live-event.ts (touchedPaths, openFileChange) | "live events" hook. openFileChange keeps the first-match order (renamed, added, deleted, modified); the toast uses cur, which equals rename.from | shell | FR-UI-24, -25, FR-EDITOR-06 |
| W4a | Shell: "/" and Cmd/Ctrl+K hotkey; commandsRef, app keys, menu command listener | hooks/shell/use-shortcuts.ts (useSearchHotkey, useAppShortcuts) | "shortcuts" hook, as two hooks so the window listeners keep their registration order | shell | FR-KEYS-01, -02, -03, FR-FIND-09, FR-EDITOR-01 |
| W4a | app-shell.tsx: modalOpen | lib/keys/keys.ts (modalOpen) | Keyboard basics live there | use-shortcuts | FR-KEYS-02, -03 |
| W4a | Shell: useAsync metadata load, viewBump, reloadKey / tree ref syncs, first-open prefetch | hooks/shell/use-open-file.ts (useOpenFile); the bump rule → lib/shell/file-version.ts (replacedCachedVersion, ShownVersion) | "file loading / cache revalidation" hook; the rule is tested (shell/file-version.test.ts) | shell | FR-UI-28, -30, NFR-PERF-OPEN-* |
| W4a | app-shell.tsx: loadFileInfo | lib/files/load-file-info.ts (loadFileInfo) | Used by two hooks (open file, live events) | use-open-file, use-live-events | FR-UI-28, FR-HIDDEN-09 |
| W4a | Shell: showEditor, revealConfirmed gate, startEdit, editAction; pending-edit effect | hooks/shell/use-start-edit.ts (useStartEdit, usePendingEdit) | Two hooks: the pending-edit effect must stay after the app-key effects | shell | FR-EDITOR-01, -13, FR-HIDDEN-10 |
| W4a | Shell: onSaved, onMoved, onRemoved, onCreated, hasUnsaved, editorText | hooks/shell/use-file-ops-callbacks.ts (useFileOpsCallbacks) | No effects. hasUnsaved → lib/shell/edit-session.ts (hasUnsavedUnder); the expanded-set remap → lib/shell/expanded.ts (remappedExpanded); the session move → movedSession | shell | FR-CHANGES-09, FR-OPS-04, FR-EDITOR-13, -14 |
| W4a | Shell: four hand-written Set copies (auto-expand, onToggle, onFolder, onCreated), the remap loop, the tab title string, the git header object, the top-level folder list, the drop folder | lib/shell/expanded.ts (withExpanded, missingAny, toggledExpanded, remappedExpanded); lib/shell/edit-session.ts (documentTitle, showsSession); lib/shell/git-header.ts (gitHeaderFor, GitHeaderState); lib/files/tree.ts (topLevelDirs); lib/files/paths.ts (folderOf) | Duplicates (showsSession was written three times, the expanded add twice); all tested under test/shell/ and files/paths.test.ts | shell, header | FR-UI-22, -23, FR-CHANGES-12, FR-TREE-14 |
| W4a | file-header.tsx FileActionsMenu: `isDir \|\| !path ? path : dirname(path)` and MainArea's drop folder | merged into lib/files/paths.ts (folderOf) | Same rule written twice | file-actions-menu, shell | FR-OPS-01, FR-TREE-14 |
| W4a | components/git/git-context.tsx: GitViewMode | defined in lib/git/git.ts, re-exported by git-context | lib/shell/git-header.ts needs it without a component import | git-context importers unchanged | FR-CHANGES-12 |
| W4a | components/file-header.tsx (file, 435 lines, baselined) | removed; split into components/header/{file-header (FileHeader), header-title (HeaderTitle), header-status (ReadOnlyBadge, EditToggle, LiveDot), history-buttons, reading-width-menu, git-buttons, file-actions-menu, theme-toggle}.tsx | Plan target; leaves the size baseline. The crumb list → lib/files/paths.ts (crumbsOf, tested). FileHeaderProps.git is now GitHeaderState (same shape) | shell | FR-UI-04…-14, FR-OPS-01, FR-PRINT-01, FR-HIDDEN-09, FR-EDITOR-01 |
| W4a | components/pdf-menu.tsx | moved to components/header/pdf-menu.tsx unchanged | Only the header uses it | file-header | FR-PRINT-02 |
| W4a | components/root-switcher.tsx (file) | removed; components/roots/root-switcher.tsx (MenuFolderPick, RootSwitcher), components/roots/no-root-view.tsx (NoRootView), hooks/roots/use-root-actions.ts (useRootActions, useMenuPick, RootActionOpts) | Hook-only code into hooks/; it was 257 lines (over the warn limit) | shell, shell-sidebar, app-shell; the contract comment in both byte-identical copies (web lib/desktop/contract.ts, desktop shared/contract.ts) | FR-UI-02, -25, -26, FR-DESK-NAV-02 |
| W4a | root-switcher.tsx: reloadHome | lib/roots/reload-home.ts (reloadHome) | A hook (useConfigClients) needs it; hooks must not import components | use-config-clients, use-unsaved-guard, use-root-actions | FR-UI-25 |
| W4a | root-switcher.tsx: base | lib/roots/folder-name.ts (folderName), tested | Kept apart from files/paths.ts basename (Q5: it also takes Windows separators and trailing slashes of absolute paths) | roots components, use-root-actions | FR-UI-26 |
| W4a | components/folder-view.tsx (file) | removed; components/folder/folder-view.tsx (FolderView), components/folder/home-view.tsx (HomeView); ignoredProps → lib/files/tree.ts (ignoredTitle); the recent list and total → lib/files/tree.ts (recentlyChanged, RECENT_LIMIT = 15, totalSize) | One view per file; the rules are tested (files/tree.test.ts). The other `· ignored by git` titles (file-link, dir-item, feed-row, search-dialog) append more text or pass undefined, so they stay (Q5) | shell | FR-UI-18, -19 |

**Verification (W4A).**
- **Checks:** web 437/437 tests (410 before; 9 new test files), lint 0 errors and 45 warnings (50
  before), typegen, tsc and build pass; check-sizes passes with an empty baseline and no warnings;
  check-test-imports ok (246 files). Desktop 27/27 tests and typecheck pass (contract comment only).
- **Bundle:** `npm run build` of 8b1b8e1 and of this branch: no CodeMirror module in the first-load
  chunks (the editor is still a `lazy()` import, now in editor-slot.tsx); first-load JS 16 files
  both, 1,609,866 → 1,615,332 B (+5,466, module wrappers of the new files); static JS 9,134,806 →
  9,143,715 B; CSS byte-identical (158,047 B); 184 files both.
- **Benchmark fixture:** NFR-PERF-API-05 and NFR-PERF-OPEN-01 measure `web/src/components/app-shell.tsx`
  as a test file, and the baseline harness (`run.sh` lat, `driver.mjs`, `plan-repo.json`) names that
  path. It no longer exists, so those rows need another fixture (e.g. the file from 8b1b8e1 copied
  into the bench root) before the W4 bench compares them.
- **Manual QA still to do (plan W4 (a)):** back / forward (buttons, Cmd+[ / ] in the desktop app),
  Cmd+I and Done / Esc, the unsaved prompt on navigation and on folder switch, root switch and the
  no-folder chooser, live rename / delete of the open file, instant re-open.

**Review (W4A).** Read 8b1b8e1...HEAD old against new: Shell's hook and effect order matches the
list above (usePref, useOptimisticHidden and useRevealConfirmed are store subscriptions, not
effects, so their position does not matter); FileView, MainArea, EditorSlot, LayoutProvider,
AppShell, the header pieces, the roots views and the folder views render the same elements, text
and aria as before (only `base` → `folderName`, `ignoredProps` → `ignoredTitle`, the crumb list →
`crumbsOf`, same results). Guard paths unchanged: the navigation guard, beforeunload (skipped
after `onLeave` / `reloadIntoNewRoot`), the forced-exit effect (`showsSession`), requestExit,
resolveUnsaved (a failed save stays in the editor), the dialog's dismiss (ignored while saving,
clears a pending open-in-editor), the folder-switch confirm and the "switched in another window"
toast. Fixes: a stray blank line in use-live-events.ts, and the hook count above. The benchmark
fixture note and the manual QA list above still stand.

## W5

CSS partials, scroll offsets with one source, and `@typescript-eslint/no-magic-numbers` as an error
for `web/src`. No user-visible text, aria, keyboard handling, DOM structure or effect order changed.

**CSS partials.** `web/src/app/globals.css` now only imports, in the old order: `tailwindcss`,
`tw-animate-css`, `shadcn/tailwind.css`, then `web/src/styles/` `theme.css` (the `@plugin`, the dark
variant, `@theme`, `:root` / `.dark` tokens, `@layer base`), `scroll-offsets.css` (step 2),
`viewer.css`, `changes.css`, `markdown.css`, `diagrams.css`, `print.css`, `highlights.css`, `pdf.css`,
`panels.css`. Each partial is a contiguous slice of the old file, cut at its section comments; the
order comment at the top of globals.css says why the order matters (R8: the print cascade and the
headless-Chrome PDF export of /print). `components.json` keeps pointing shadcn at globals.css.

**Scroll offsets.** The TS constants are the source: `CHANGE_SCROLL_OFFSET_PX` (96,
lib/constants/layout.ts) and `STICKY_OFFSET_PX` (72, lib/layout/constants.ts, the offset stickyScroll
keeps a heading at, which the old 4.5rem heading scroll margin already matched).
`styles/scroll-offsets.css` holds their rem values as `--change-scroll-offset` (6rem) and
`--heading-scroll-offset` (4.5rem); the five `scroll-margin-top` rules use the variables, and
`test/layout/scroll-offsets.test.ts` fails if a value drifts (px = rem × 16). New row NFR-LIMIT-WEB-35.

**Magic numbers.** The 47 warnings before W5 are down to one: `app-shell.tsx` `slice(0, 200)` (the
search-highlight cap). W4a is splitting that file in parallel, so it is left alone; an override keeps
the rule a warning for that one file, with a comment to drop it after the split.

| Phase | What (old path:symbol) | Action (removed / merged into / shim) | Why (which of the 4 questions) | Dependents updated | FR/NFR checked |
|---|---|---|---|---|---|
| W5 | app/globals.css (663 lines) | split into styles/{theme,viewer,changes,markdown,diagrams,print,highlights,pdf,panels}.css, imported in the same order | Needed: all of it (the compiled CSS is byte-identical). Depends on it: layout.tsx import; highlights.test.ts read it. Breaks: nothing if the order holds (R8). Shorter: each partial holds one feature's rules | highlights.test.ts scans every partial (change-word lives in changes.css); comments in code-theme-pref.ts, highlights.ts, render.ts, print/layout.ts; docs/pdf-export.md; FR-PRINT-01, NFR-A11Y-07 refs; site/src/app/globals.css comment | FR-PRINT-*, FR-VIEW-MD-*, NFR-A11Y-07 |
| W5 | the 6rem / 4.5rem `scroll-margin-top` literals (×3, ×2) | `var(--change-scroll-offset)` / `var(--heading-scroll-offset)` from styles/scroll-offsets.css | Duplicate values with a TS twin and only a comment pinning them; now one source plus a test | lib/constants/layout.ts and lib/layout/constants.ts comments; FR-VIEW-MD-02 ref | FR-VIEW-MD-02, -09, NFR-LIMIT-WEB-35 |
| W5 | find-bar.tsx 229; use-find.ts 300; folder-view.tsx 15; blame-view.tsx 1000, 7; toc-list.tsx 0.5 | local IME_COMPOSING_KEY_CODE, LATE_PICK_MS, RECENT_FILES_LIMIT, SHORT_SHA_LENGTH, ROW_PAD_REM; `MS_PER_SECOND` | Named where used (one user each) | — | FR-FIND-*, FR-UI-*, FR-GIT-*, FR-VIEW-TOC-* |
| W5 | use-events.ts 1000 / 30000; use-highlight.ts 2000, 1000, 10, 9, `h / 3`, 120; use-pan-zoom.ts 0.01, 48, 0.25, 0.5 (×4), 1e-4, 16, ±60, 0.01 / 0.005, deltaMode 1 / 2 | local SSE_RETRY_BASE_MS / SSE_RETRY_MAX_MS; MAX_HIGHLIGHT_RANGES, PHRASE_SCORE, DISTINCT_TERM_SCORE, OVERLAP_SCORE, SCROLL_TARGET_DIVISOR, HIGHLIGHT_APPLY_DEBOUNCE_MS; MIN_FIT_SCALE, MIN_VISIBLE_PX, MIN_VISIBLE_SHARE, OVERFLOW_SLACK_PX, FIT_SNAP_SCALE_EPS, WHEEL_LINE_PX, WHEEL_DELTA_CLAMP, PINCH_ZOOM_RATE, WHEEL_ZOOM_RATE; `WheelEvent.DOM_DELTA_LINE` / `DOM_DELTA_PAGE` | Named where used. `h / 3` keeps the division (a divisor constant, not `h * (1/3)`, which could differ in the last bit) | NFR-LIMIT-WEB-26, -33 refs | NFR-LIMIT-WEB-26, -32, -33, FR-VIEW-SVG-01, FR-VIEW-MD-08 |
| W5 | charCodeAt literals 9 / 10 / 13, 0xd800 / 0xdbff, 0x10ffff (×2), `toString(16)` in find/core.ts, highlight/code-window.ts, outline/csharp/tokenize.ts, outline/html.ts, edit/complete.ts | new lib/constants/chars.ts (TAB_CODE, LF_CODE, CR_CODE, HIGH_SURROGATE_MIN/MAX, MAX_CODE_POINT, HEX_RADIX); tokenize.ts `i += 3` → NULL_ASSIGN.length; complete.ts `/ 3` → PARENT_SEGMENT.length | Shared by five tested modules (no imports, alias-free) | — | FR-FIND-*, FR-VIEW-OUT-*, FR-EDITOR-* (link completion) |
| W5 | highlight/code-lines.ts:HIGHLIGHT_MAX_BYTES | moved to lib/highlight/constants.ts | Feature limit belongs in the feature constants | code-block, code-viewer, code-lines, json-viewer, text-viewer imports; NFR-LIMIT-WEB-01 ref | NFR-LIMIT-WEB-01, FR-VIEW-CODE-* |
| W5 | changes/change-rules.ts:DOCX_MAX | moved to lib/changes/constants.ts. CONTENT_MAX stays in change-rules.ts: app-shell.tsx imports it and W4a owns that file (no re-export shims, §1.4) | Feature limit belongs in the feature constants | change-rules.ts, change-rules.test.ts; NFR-LIMIT-WEB-17, NFR-LIMIT-DOCX-01, NFR-LIMIT-DUP-02 refs | NFR-LIMIT-WEB-17, NFR-LIMIT-DUP-02 |
| W5 | print/layout.ts:PAPER, PaperKey, MARGIN, MM; `contentHmm / 3` | PAPER / PaperKey / MARGIN / MM moved to lib/print/constants.ts (MM = CSS_PX_PER_INCH / MM_PER_INCH, the same 96 / 25.4); local LEAD_MAX_PAGE_DIVISOR | Only layout.ts uses them; the geometry table sits with the other feature constants | layout.ts; NFR-LIMIT-PDF-03, NFR-LIMIT-DUP-06 refs | FR-PRINT-03, NFR-LIMIT-PDF-03 |
| W5 | web/eslint.config.mjs no-magic-numbers "warn" | "error" for src/** (off in constants modules); app-shell.tsx overridden to "warn" until W4a | Final step of §5 | docs/development.md ESLint paragraph | — |

**Verification (W5).**
- **Compiled CSS:** after the split the built stylesheet is byte-identical to the one built from
  8b1b8e1 (`cmp` of `out/_next/static/chunks/*.css`, 158,047 B, same chunk hash). After the
  scroll-offset step the only differences (rule-by-rule diff) are one new
  `:root{--change-scroll-offset:6rem;--heading-scroll-offset:4.5rem}` rule and the five
  `scroll-margin-top` values written as `var(...)`; rules and their order are otherwise unchanged.
- **Print / PDF (R8):** the print and PDF rules compile to the same bytes in the same order, and the
  only CSS change (scroll-margin-top) has no effect on printed layout. The print JS keeps the same
  values (PAPER literal unchanged, MM computed by the same 96 / 25.4 division). No separate PDF byte
  comparison was run.
- **Checks:** web 412/412 tests (2 new: scroll-offsets), lint 0 errors / 4 warnings (50 before),
  typegen, tsc and build pass; check-sizes passes (2 baselined offenders, unchanged); check-test-imports
  ok (232 files). pytest and desktop not run (untouched).

### W5 review

- **Built CSS re-checked independently:** rebuilt at 8b1b8e1 and at the W5 head and diffed the
  stylesheet rule by rule. The only differences are the new `:root` rule with the two scroll-offset
  variables and the five `scroll-margin-top` declarations now reading them; every other rule,
  including all `@media print` and PDF rules, is unchanged and in the same order. A PDF comparison is
  not needed: print output depends only on rules that did not change.
- **Magic-number constants:** reviewed each; names state the meaning (units in the name, a doc
  comment where the value needs a reason). Only change: the find bar's IME comment no longer
  repeats the 229 that `IME_COMPOSING_KEY_CODE` now names.
- **Lint:** `no-magic-numbers` at "error" gives 0 errors; the one remaining warning is
  `app-shell.tsx` (`slice(0, 200)`), kept at "warn" until W4a splits the shell.

## F

Ruff ratchet cleanup: 18 baselined findings down to 1 (scripts/ruff-baseline.json shrunk to one entry).

- **Fixed (behaviour-neutral):** I001 in `server/deltadeck/__main__.py` (the inline comment moved
  above the import; the import itself is unchanged, so PyInstaller's entry point is unaffected);
  PLW1510 x4 (explicit `check=False`, which is the default); RUF015 (`next(...)` instead of `[...][0]`
  in a test); SIM115 x5 (`Path.read_text()` / `read_bytes()` instead of bare `open().read()` in tests,
  which also closes the handles); SIM117 x2 (nested `with` blocks merged); RUF059 x2 (unused `dirs`
  renamed `_dirs`); PLC3002 x2 (`(lambda f: ...)(tree_paths(c)[0])` rewritten with a walrus, still
  one tree request per poll).
- **Kept: UP031 in `server/tests/seen/test_routes.py`.** The test posts hand-written JSON containing
  `NaN` (which `json.dumps` would not produce) with the root spliced in by `%s`. An f-string or
  `.format` would need every literal brace doubled, which reads worse than the percent form.
- No PLR2004 findings remained in the baseline, so no new constants were needed.

## F (prep)

Groundwork before the final phase. Behaviour-neutral: only docs, scripts, tests and the ruff
baseline changed.

- **Requirements reference check.** `scripts/check-requirements.mjs` (with the parser in
  `scripts/requirements-refs.mjs`, no dependencies) reads every table row in `functional.md` and
  `non-functional.md` and fails when a referenced file is missing or a named symbol, route string,
  CSS text or test name no longer appears in it. It now passes: 658 rows, 2,282 file refs, 1,753
  symbols, 833 tests (9 free-text notes skipped). About 67 rows with stale references were fixed:
  bench harness paths, web components that had moved and were given as bare names, prose where
  desktop menu, bridge, hiding and workflow rows should name symbols, and two rows with code in the
  Value column. It runs in the CI guards job and is listed in `docs/development.md`.
- **Coverage gaps re-ranked.** 118 of 384 functional rows are untested or tested in part (78
  UNTESTED, 40 partial), ranked high 22, medium 60, low 36, with the ten highest-risk rows listed
  as the next tests to write. FR-TREE-06 is now tested and left the list; rows the old list missed
  (desktop server log and dialogs, installer CLI and cleanup, window-state atomic writes, routing)
  are ranked.
- **Ruff baseline.** 18 findings down to 1 (see "## F" above); the one kept is UP031 in
  `server/tests/seen/test_routes.py`.
- **Checks at each commit:** pytest (463), check-ruff, check-sizes, check-test-imports,
  check-requirements, web tests and lint. Desktop not built or run (untouched).

## F (final verification)

- Desktop: `npm run build:server && npm run dist:mac` built deltadeck-0.2.9-mac-arm64.dmg; the frozen server's `--self-check` passed (sqlite, FTS5 contentless delete, docx, watchfiles). `npm run e2e` (dev) and `npm run e2e:packaged` both PASS: tree, FTS search, PDF export (markdown and mermaid), hung print page 504, clean quit.
- Bench, P0 (969080b) vs HEAD on the frozen repo fixture, alternated P0, HEAD, P0, HEAD (load 8–18):
  - Pair 2: 0 flags out of 332 metrics; median delta 0%, 311 within ±15%. Server latency within ±5% on every route; cold/warm start within +1…+9%; server memory ±1 MB; tab memory after GC +3%; first-load JS +0.5% (10 KB); CSS +178 B (scroll-offset variables).
  - Pair 1: 8 flags (pre-GC JS heap and mid-navigation DOM counts, one cold big-folder index, one open settle time), none reproduced in pair 2 and none in after-GC or footprint metrics: load noise.
- Verdict: no regression. Manual QA of the UNTESTED shell paths (back/forward, Cmd+I/Esc, unsaved prompt, root switch, live rename/delete, instant re-open) is left to the maintainer before merging to main.
