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
