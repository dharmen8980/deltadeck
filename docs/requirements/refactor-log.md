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
