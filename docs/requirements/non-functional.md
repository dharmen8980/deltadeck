# Non-functional requirements

How fast, how big, how safe and how robust DeltaDeck has to stay. Together with
[Functional requirements](functional.md) this is the refactor checklist: a
behaviour-neutral change keeps every value here inside its tolerance.

- **IDs** are `NFR-<CATEGORY>-<NN>` and stable; never renumber or reuse one.
- **Measured** rows (Performance, Memory, Bundle size) are from commit 2d7f7d0
  on macOS, two full runs, run 2 as the baseline. Numbers are medians.
  **Defined** rows (limits, rules) are read from the code and are exact.
- **Defined at** is `file (symbol, ...)`, the constant, function or class that
  holds the value (`edit/constants.ts (EDIT_MAX_BYTES)`), relative to
  `server/deltadeck/`, `web/src/` or `desktop/src/` unless another folder is
  given. References name symbols, never line numbers, so they survive code
  moving within a file; renaming or moving the symbol updates the row. **Verified by** uses the same
  test naming as the functional list (`*.py` = `server/tests/`, `*.test.ts` =
  `web/test/`, `*.test.js` = `desktop/test/`). **UNTESTED** means nothing pins
  the value.
- **Keeping it updated:** a change that moves a measured number past its
  tolerance either gets fixed or updates the baseline here with the reason, in
  the same PR. A change to a constant updates its row.

## Re-running the baseline

```sh
SKIP_BUILD=1 scripts/bench/run.sh      # drop SKIP_BUILD to rebuild web/out first; about 5 min
python3 scripts/bench/harness/summarize.py scripts/bench/baseline <results dir>   # flags changes over TOL=0.15 as REGRESSION?
PHASES="start lat bundle open code mem" scripts/bench/run.sh                     # any subset of phases
```

Compare before/after a change on the same machine, same session (the
committed baseline predates the repo fixture, so its repo rows are not
comparable):

```sh
git worktree add ../deltadeck-before <before commit>   # then uv sync and cd web && npm ci there
REPO=../deltadeck-before OUT_DIR=$TMPDIR/bench-before scripts/bench/run.sh
OUT_DIR=$TMPDIR/bench-after scripts/bench/run.sh        # REPO defaults to this checkout
python3 scripts/bench/harness/summarize.py $TMPDIR/bench-before $TMPDIR/bench-after
```

`REPO` is only the code under test (its `.venv` server and `web/out`); the
harness scripts, plans and fixtures always come from this checkout.

The harness is in `scripts/bench/` (`run.sh`, `harness/`, `fixtures/`, and
`baseline/`, the raw results of the baseline below); `harness/...` paths in
the tables are relative to it. Setup (playwright-core, system Chrome) is in
[Development](../development.md#benchmarks).

- Starts its own servers from source (`.venv/bin/python -m deltadeck
  --data-dir <results>/data-*`) on ports 8780-8783 (`BENCH_PORT_BASE` moves
  them) and stops them. Never touches 8765/8766 or the desktop app; leaves
  `git status` clean. Fixtures and results go to `BENCH_DIR` (default
  `$TMPDIR/deltadeck-bench`, outside the repo).
- Folders: `repo`, this repo frozen at 969080b (`fixtures/build.sh`
  (REPO_FIXTURE_COMMIT): `git archive` without `node_modules`, `.venv` or
  `out`, one local commit; `BENCH_ROOT_REPO` overrides it), so its files stay
  put however the code moves. The baseline below was taken on the live
  checkout at 2d7f7d0 (3,661 indexed files, incl. `web/out` and `site/`);
  repo rows name files by their path in the fixture; `root2` (tables, docx,
  diagrams; git history from `fixtures/root2.bundle`); `coderoot` (5k-line
  `big5000.py`, `package-lock.json`); `big` (20,001 files, rebuilt with a
  fixed seed by `fixtures/gen-big.py`). `fixtures/build.sh` builds them on the
  first run.
- Server latencies: one first call, then the median of 10 warm calls (`curl
  -w`). UI: headless Chrome 1400×900. Memory "fp" is macOS `footprint`; JS
  heap and DOM nodes from Chrome's performance metrics.
- Compare each script only against itself (`code.mjs` and `driver.mjs` reach
  the same file by different paths and report different DOM counts).

## Performance

### Startup and indexing

| ID | Requirement | Value/baseline | Defined at | Verified by |
|---|---|---|---|---|
| NFR-PERF-START-01 | Server launch → first `/api/config` 200, repo | 352 ms, ±15% | harness/srv.py (median of 3) | run.sh `start` |
| NFR-PERF-START-02 | Same, 20k folder | 405 ms, ±15% | harness/srv.py (median of 2) | run.sh `start` |
| NFR-PERF-START-03 | Restart with an existing index → `/api/config` 200, repo | 359 ms, ±15% | harness/srv.py | run.sh `start` |
| NFR-PERF-IDX-01 | Index build from empty data dir, repo | 4.38 s, ±15% | launch → `/api/search` `indexing:false` | run.sh `start` |
| NFR-PERF-IDX-02 | Index build, 20k folder | median 4.96 s (3.9-6.0), ±20% | same | run.sh `start` |
| NFR-PERF-IDX-03 | Index ready on restart, repo / 20k | 364 / 491 ms, ±15% | same data dir reused | run.sh `start` |
| NFR-PERF-IDX-04 | Indexed file counts, repo (live checkout; the fixture's count differs) / 20k / root2 / coderoot | 3,661 / 20,001 / 7 / 3, exact | search status | run.sh `start` |

### Server endpoints

Tolerance "+5 ms" is absolute on the median.

| ID | Requirement | Value/baseline (first / median, size) | Defined at | Verified by |
|---|---|---|---|---|
| NFR-PERF-API-01 | `/api/config` | 1.6 / 1.2 ms, 937 B; +5 ms | harness/lat.py | run.sh `lat` |
| NFR-PERF-API-02 | `/api/tree`, repo | 35.7 / 35.2 ms, 922 KB; ±15% | harness/lat.py | run.sh `lat` |
| NFR-PERF-API-03 | `/api/tree`, 20k folder | 141.8 / 140.5 ms, 2.36 MB; ±15% | harness/lat.py | run.sh `lat` |
| NFR-PERF-API-04 | `/api/file`, hiding.py (fixture path; label `file-hiding.py`) | 1.8 / 1.3 ms, 141 B; +5 ms | harness/lat.py | run.sh `lat` |
| NFR-PERF-API-05 | `/api/content`, app-shell.tsx / README.md / package-lock.json | 2.0 / 1.4 / 3.3 first, 1.7 / 1.3 / 3.2 ms median; 45 / 10.6 / 580 KB; +5 ms | harness/lat.py | run.sh `lat` |
| NFR-PERF-API-06 | `/api/csv`, orders-25k page 1 | 27.6 / 27.2 ms, 198 KB; ±15% | harness/lat.py | run.sh `lat` |
| NFR-PERF-API-07 | `/api/csv`, offset 24000, cold (single call) | 21.5 ms, 41 KB; ±20% (run 2 only) | harness/lat.py | run.sh `lat` |
| NFR-PERF-API-08 | `/api/csv`, offset 24000, warm (checkpoints) | 10.2 / 9.7 ms; ±15% | harness/lat.py | run.sh `lat` |
| NFR-PERF-API-09 | `/api/csv`, small.csv | 2.9 / 2.8 ms, 7.8 KB; +5 ms | harness/lat.py | run.sh `lat` |
| NFR-PERF-API-10 | `/api/xlsx`, sheet 0 page 1 | 75-99 / 16.3 ms, 17 KB; median ±15%, first ±30% | harness/lat.py | run.sh `lat` |
| NFR-PERF-API-11 | `/api/xlsx`, offset 3000 | 37.3 / 36.8 ms, 9.2 KB; ±15% | harness/lat.py | run.sh `lat` |
| NFR-PERF-API-12 | `/api/docx` html (first converts, then cached) | 167 / 2.7 ms, 279 KB; ±15% / +5 ms | harness/lat.py | run.sh `lat` |
| NFR-PERF-API-13 | `/api/docx` markdown after html (one shared conversion) | 2.4 / 2.2 ms, 126 KB; stays <10 ms | harness/lat.py | run.sh `lat`; documents/test_docx_cache.py::test_markdown_and_html_requests_share_one_conversion |
| NFR-PERF-API-14 | `/api/search` "render" repo / "hid" repo / "memory" 20k | 32.0 / 23.8 / 31.2 ms median; ±15% | harness/lat.py | run.sh `lat` |
| NFR-PERF-API-15 | `/api/git/status`, repo / root2 | 52 / 80 ms first, 1.0 ms cached; first ±20% | harness/lat.py | run.sh `lat` |

### Click to open (real UI)

Text = click until text visible, colour = first highlighted span, settled = no
more DOM changes, req = API requests. Tolerance: cold ±15%; warm and Back ±25%
or +15 ms under 60 ms. Request counts must not grow.

| ID | Requirement | Value/baseline: cold text / colour / settled, req · warm text / settled, req · Back text / settled (ms) | Defined at | Verified by |
|---|---|---|---|---|
| NFR-PERF-OPEN-01 | app-shell.tsx | 49 / 171 / 417, 4 · 56 / 62, 3 · 54 / 53 | harness/open.mjs | run.sh `open` |
| NFR-PERF-OPEN-02 | viewers/code-viewer.tsx (fixture path) | 37-55 / 94-109 / 79-104, 3 · 52 / 52, 3 · 45-59 / 44-59 | harness/open.mjs | run.sh `open` |
| NFR-PERF-OPEN-03 | names.py (fixture path) | 49 / 63 / 83, 3 · 48 / 54, 3 · 37-46 / 43-46 | harness/open.mjs | run.sh `open` |
| NFR-PERF-OPEN-04 | hiding.py (fixture path) | 47 / 79 / 91, 4 · 53 / 61, 3 · 57 / 66 | harness/open.mjs | run.sh `open` |
| NFR-PERF-OPEN-05 | README.md | 66 / 145 / 135, 5 · 47 / 66, 4 · 53 / 72 | harness/open.mjs | run.sh `open` |
| NFR-PERF-OPEN-06 | docs/configuration.md | 61 / 110 / 112, 4 · 53 / 93, 3 · 58 / 96 | harness/open.mjs | run.sh `open` |
| NFR-PERF-OPEN-07 | readers.py (root2 fixture copy) | 33 / 76 / 117, 4 · 35 / 35, 3 · n/a | harness/open.mjs | run.sh `open` |
| NFR-PERF-OPEN-08 | small.csv | 87 / – / 86, 4 · 35 / 34, 3 · 35-48 / 34-47 | harness/open.mjs | run.sh `open` |
| NFR-PERF-OPEN-09 | orders-25k.csv | 82 / – / 103, 5 · 34 / 41, 3 · 38 / 51 | harness/open.mjs | run.sh `open` |
| NFR-PERF-OPEN-10 | sales-3500.xlsx | 56 / – / 55, 4 · 47 / 47, 3 · 35 / 35 | harness/open.mjs | run.sh `open` |
| NFR-PERF-OPEN-11 | report.docx | 107 / – / 135, 4 · 51 / 113, 3 · 89 / 106 | harness/open.mjs | run.sh `open` |
| NFR-PERF-OPEN-12 | diagram.md (mermaid) | 38 / 63 / 250, 5 (+18 static chunks first time) · 32 / 38, 4 · 39 / 41 | harness/open.mjs | run.sh `open` |
| NFR-PERF-OPEN-13 | 10 rapid clicks, 120 ms apart | last file's text at 40 ms; quiet 1,796 ms after click 1; 40 API requests | harness/open.mjs | run.sh `open` |
| NFR-PERF-OPEN-14 | Requests per open | exactly 3 warm, 3-5 cold; must not grow | harness/open.mjs | run.sh `open` |

### Bundle size

| ID | Requirement | Value/baseline | Defined at | Verified by |
|---|---|---|---|---|
| NFR-SIZE-01 | `web/out/_next/static` total | 9,271,005 B in 167 files (JS 9,109,767, CSS 158,047); +5% | baseline/bundle-disk.json (written by run.sh) | run.sh `bundle` |
| NFR-SIZE-02 | All of `web/out` | 9,350,056 B; +5% | same | run.sh `bundle` |
| NFR-SIZE-03 | JS on first page load | 2,145,467 B in 22 files; +5%, file count must not grow | harness/bundle.mjs | run.sh `bundle` |
| NFR-SIZE-04 | CSS on first page load | 158,047 B, 1 file; +5% | harness/bundle.mjs | run.sh `bundle` |
| NFR-SIZE-05 | Extra JS on first code open | 0 B (viewer and highlighter load at start); stays 0 or the change is explained | harness/open.mjs | run.sh `open` |
| NFR-SIZE-06 | Extra static chunks on first mermaid diagram | 18, ±2 | harness/open.mjs | run.sh `open` |

## Memory

Tolerance ±10% unless noted.

| ID | Requirement | Value/baseline: tab fp / JS heap / DOM nodes / server fp | Defined at | Verified by |
|---|---|---|---|---|
| NFR-MEM-SRV-01 | Server idle after indexing, repo / 20k / root2 | server 82 / 75 / 58 MB | harness/mem.py | run.sh `mem` |
| NFR-MEM-TAB-01 | Idle on README, repo (after GC) | 111 MB / 17.3 MB / 752 / 72 MB | harness/driver.mjs | run.sh `mem` |
| NFR-MEM-TAB-02 | Idle, coderoot (after GC) | 102 MB / 14.8 MB / 301 | harness/driver.mjs | run.sh `mem` |
| NFR-MEM-TAB-03 | hiding.py viewer (`code.mjs`: coderoot's frozen copy / `driver.mjs`: the repo fixture's) | 145 / 173 MB; 18.6 / 32.8 MB; 2,788 / 6,780; 73 MB | harness/code.mjs, harness/driver.mjs | run.sh `code`, `mem` |
| NFR-MEM-TAB-04 | hiding.py (repo fixture) in the editor | 150 MB / 25.7 MB / 1,924 / 73 MB | harness/driver.mjs | run.sh `mem` |
| NFR-MEM-TAB-05 | 5k-line big5000.py (fresh tab, after GC) | 186 MB / 20.8 MB / 45,923 | harness/code.mjs | run.sh `code` |
| NFR-MEM-TAB-06 | package-lock.json Source (`code.mjs`) / viewer / editor (`driver.mjs`) | 186 / 133 / 156 MB; 20.6 / 21.3 / 27.0 MB; 33,877 / 2,635 / 3,353 | harness/code.mjs, harness/driver.mjs | run.sh `code`, `mem` |
| NFR-MEM-TAB-07 | 20k folder idle (after GC) / after one open | 115 / 138 MB; 18.6 / 25.7 MB; 994 / 1,352; 87 / 82 MB | harness/driver.mjs | run.sh `mem` |
| NFR-MEM-TAB-08 | orders-25k.csv first page | 175 MB / 38.3 MB / 2,117 / 83 MB | harness/driver.mjs | run.sh `mem` |
| NFR-MEM-TAB-09 | orders-25k.csv deep page (row 24,900) | 166 MB / 38.4 MB / 3,687-4,996 / 78 MB | harness/driver.mjs | run.sh `mem` |
| NFR-MEM-TAB-10 | sales-3500.xlsx | 179 MB / 31.6 MB / 2,781 / 80 MB | harness/driver.mjs | run.sh `mem` |
| NFR-MEM-TAB-11 | After leaving the tables (no GC / GC) | 199 / 140 MB; 42.4 / 29.6 MB; 3,603 / 2,979 | harness/driver.mjs | run.sh `mem` |
| NFR-MEM-TAB-12 | Mid-way through 2 min navigation (77 opens, edits, searches) | 225 MB / 46.8 MB / 3,221 / 68 MB; ±15% | harness/driver.mjs | run.sh `mem` |
| NFR-MEM-TAB-13 | After the 2 min, back on README (after GC) | 198 MB / 47.2 MB / 3,221 / 63 MB; ±15% | harness/driver.mjs | run.sh `mem` |
| NFR-MEM-TOT-01 | Headless Chrome + server, idle / after 2 min | 308 / 392 MB total fp | harness/driver.mjs | run.sh `mem` |

Memory bounds set in code (they keep the numbers above from growing with use):

| ID | Requirement | Value | Defined at | Verified by |
|---|---|---|---|---|
| NFR-MEM-CAP-01 | Open-file cache | 40 files / 30 MB / 4 MB per item | web/src/lib/files/cache/constants.ts (FILE_CACHE_MAX_ENTRIES, FILE_CACHE_MAX_BYTES, FILE_CACHE_ENTRY_MAX_BYTES); web/src/lib/files/file-cache.ts (store) | files/cache/file-store.test.ts::FileStore drops the least recently used paths beyond its limits |
| NFR-MEM-CAP-02 | File info entries cached | 200 | web/src/lib/files/cache/constants.ts (FILE_INFO_MAX) | UNTESTED |
| NFR-MEM-CAP-03 | Render caches: fenced code / highlighted texts / mermaid SVG | 300 entries 4 M chars / 12 entries 24 M / 40 entries 8 M | web/src/lib/highlight/constants.ts (BLOCK_CACHE_MAX_ENTRIES, BLOCK_CACHE_MAX_BYTES, LINES_CACHE_MAX_ENTRIES, LINES_CACHE_MAX_BYTES); web/src/lib/highlight/render.ts (blockCache, linesCache); web/src/lib/diagrams/mermaid-render.ts (rendered); web/src/lib/diagrams/constants.ts (MERMAID_CACHE_ENTRIES, MERMAID_CACHE_CHARS) | files/cache/lru-cache.test.ts (LruCache) |
| NFR-MEM-CAP-04 | Outline cache | 24 files | web/src/lib/outline/cache.ts (LruCache); web/src/lib/outline/constants.ts (OUTLINE_CACHE_MAX) | outline/cache.test.ts::cache… |
| NFR-MEM-CAP-05 | Docx conversion cache | 16 entries / 96 MB | docx/limits.py (CACHE_ENTRIES, CACHE_BYTES) | documents/test_docx_cache.py::test_cache_is_bounded |
| NFR-MEM-CAP-06 | CSV offset index | 8 files, 50,000 checkpoints each | readers/delimited.py (CSV_CHECKPOINTS_MAX); readers/table.py (CSV_INDEX_FILES) | UNTESTED |
| NFR-MEM-CAP-07 | SQLite page cache (search) | 8 MiB | search/constants.py (CACHE_KIB) | UNTESTED |
| NFR-MEM-CAP-08 | SSE queue per subscriber | 256 events | tree/pubsub.py (STREAM_QUEUE_MAX, Broadcaster.subscribe) | UNTESTED |
| NFR-MEM-CAP-09 | Seen snapshots | 2M chars each; 1000 or 64M chars total; 20,000 rows/root | seen/constants.py (SNAPSHOT_MAX_CHARS, SNAPSHOTS_TOTAL_CHARS, SNAPSHOTS_MAX, SEEN_MAX_PER_ROOT) | seen/test_db.py::test_limits_and_pruning |
| NFR-MEM-CAP-10 | Virtualised views | code lines and table rows outside the viewport carry no text (20-row overscan) | components/viewers/code/code-lines.tsx (CodeLines); lib/highlight/code-lines-dom.ts (LineView); lib/layout/table-layout.ts (OVERSCAN) | highlight/code-window.test.ts; layout/virtual-rows.test.ts |
| NFR-MEM-CAP-11 | Switched-away root freed | old per-root app, index and streams released on switch | roots/switcher.py (RootSwitcher._start, RootSwitcher.startup, RootSwitcher.shutdown, RootSwitcher.switch_to) | roots/test_switcher.py::test_switched_away_index_stops_and_is_freed |

## Limits and thresholds

### Reading and tables

| ID | Requirement | Value | Defined at | Verified by |
|---|---|---|---|---|
| NFR-LIMIT-SRV-01 | `/api/content` max (413 above) | 2 MB | readers/text.py (CONTENT_MAX) | api/test_large.py::test_content_413_and_small_file_whole |
| NFR-LIMIT-SRV-02 | Whole file as one segment | ≤256 KB | readers/text.py (SMALL_TEXT) | api/test_large.py::test_content_413_and_small_file_whole |
| NFR-LIMIT-SRV-03 | Initial head and tail | 128 KB each | readers/text.py (HEAD_TAIL) | api/test_large.py::test_initial_head_and_tail |
| NFR-LIMIT-SRV-04 | Max chunk length | 1 MB | readers/text.py (CHUNK_MAX) | api/test_large.py::test_chunk_capped_and_aligned |
| NFR-LIMIT-SRV-05 | Line-lookup window | 256 KB | readers/text.py (LINE_WINDOW) | api/test_large.py::test_line_lookup |
| NFR-LIMIT-SRV-06 | CSV rows per page | 5000 | readers/delimited.py (CSV_MAX_ROWS) | api/test_security_and_api.py::test_csv_truncation |
| NFR-LIMIT-SRV-07 | xlsx rows per page | 1000 | readers/xlsx.py (XLSX_MAX_ROWS) | api/test_security_and_api.py::test_csv_xlsx |
| NFR-LIMIT-SRV-08 | Table cells per page | 60,000 | readers/table.py (TABLE_MAX_CELLS) | documents/test_table_paging.py::test_csv_page_size_estimated_for_wide_last_page |
| NFR-LIMIT-SRV-09 | Table columns | 200 | readers/table.py (TABLE_MAX_COLS) | api/test_security_and_api.py::test_csv_wide_and_long_cells_capped |
| NFR-LIMIT-SRV-10 | Chars per cell (cut with …) | 1000 | readers/table.py (TABLE_CELL_MAX) | api/test_security_and_api.py::test_csv_wide_and_long_cells_capped |
| NFR-LIMIT-SRV-11 | Cell text per page | 4 MB | readers/table.py (TABLE_MAX_CHARS) | UNTESTED |
| NFR-LIMIT-SRV-12 | CSV rows counted up to, estimated past | 64 MB | readers/delimited.py (CSV_COUNT_MAX) | api/test_security_and_api.py::test_csv_huge_file_row_count_estimated |
| NFR-LIMIT-SRV-13 | CSV checkpoint interval | every 1000 rows | readers/delimited.py (CSV_CHECKPOINT) | documents/test_table_paging.py (fixture small_pages) |
| NFR-LIMIT-SRV-16 | Largest page offset | 10^12 | readers/table.py (PAGE_OFFSET_MAX); web/src/lib/layout/table-pager.ts (PAGE_OFFSET_MAX) | layout/table-pager.test.ts::pager: go to row and shrunken files |
| NFR-LIMIT-SRV-27 | Longest root-relative path | 4096 | fs/relpath.py (PATH_MAX) | UNTESTED |

### Editing and uploads

| ID | Requirement | Value | Defined at | Verified by |
|---|---|---|---|---|
| NFR-LIMIT-SRV-17 | Text save max | 2 MB | config/defaults.py (EDIT_MAX_BYTES); config/settings.py (Settings.edit_max_bytes); web/src/lib/edit/constants.ts (EDIT_MAX_BYTES) | api/test_edit_disabled_and_auth.py::test_body_size_limit |
| NFR-LIMIT-SRV-18 | Upload per file (`--upload-max-mb`) | 25 MB | config/defaults.py (DEFAULT_UPLOAD_MAX_MB); config/settings.py (Settings.upload_max_bytes); edit/routes.py (POST /api/edit/upload) | edit/test_edit_ops.py::test_upload |
| NFR-LIMIT-SRV-19 | Files / fields per upload | 20 / 20 | api/constants.py (MAX_UPLOAD_FILES, MAX_UPLOAD_FIELDS); edit/routes.py (POST /api/edit/upload) | UNTESTED |
| NFR-LIMIT-SRV-20 | Upload body cap | upload max × 20 + 1 MB | api/limits.py (UPLOAD_HEADROOM, upload_budget); api/app.py (create_app) | UNTESTED |
| NFR-LIMIT-SRV-21 | Upload extensions | png jpg jpeg gif webp svg pdf md mmd txt csv json yaml yml py sh log | config/defaults.py (DEFAULT_UPLOAD_EXT) | edit/test_edit_ops.py::test_upload; edit/test_edit_safety.py::test_upload_name_rules |
| NFR-LIMIT-SRV-22 | Name length | 255 UTF-8 bytes (upload extension ≤32) | edit/guard.py (WriteGuard.check_name); edit/names.py (sanitize_upload_name); edit/constants.py (MAX_NAME_BYTES, MAX_UPLOAD_EXT_BYTES) | edit/test_edit_safety.py::test_traversal_and_bad_names |
| NFR-LIMIT-SRV-23 | Clash suffix ` (n)` | up to 999 | edit/constants.py (MAX_SUFFIX); edit/upload.py (UploadOps.upload) | UNTESTED |
| NFR-LIMIT-SRV-24 | History text per version | 2 MB | edit/constants.py (HISTORY_TEXT_MAX); edit/recovery_ops.py (RecoveryOps.history_content) | UNTESTED |
| NFR-LIMIT-SRV-25 | History versions per file (`--history-keep`) | 50 (min 1) | config/defaults.py (DEFAULT_HISTORY_KEEP); config/settings.py (Settings.__post_init__) | edit/test_edit_ops.py::test_save_atomic_conflict_history |
| NFR-LIMIT-SRV-26 | View-only kinds with editing on | docx | edit/constants.py (VIEW_ONLY_EXT); edit/ops.py (FileOps.save) | documents/test_docx_cache.py::test_docx_not_editable |

### Control APIs

| ID | Requirement | Value | Defined at | Verified by |
|---|---|---|---|---|
| NFR-LIMIT-SRV-28 | Recent folders | 10 | config/defaults.py (RECENT_MAX) | roots/test_picker.py::test_pick_switch_forget |
| NFR-LIMIT-SRV-29 | `/api/roots`, `/api/hiding` JSON body | 64 KB | roots/constants.py (ROOTS_JSON_MAX); api/gates.py (RootGate.__call__) | UNTESTED |
| NFR-LIMIT-SRV-30 | `/api/seen` JSON body | 2M × 6 + 4 MB | seen/models.py (SEEN_JSON_MAX); api/limits.py (JSON_ESCAPE_FACTOR, SEEN_JSON_HEADROOM, json_budget) | seen/test_routes.py::test_body_limit |
| NFR-LIMIT-SRV-33 | Client id length (seen, hiding) | 64 | api/limits.py (CLIENT_ID_MAX); api/models.py (ClientBody) | UNTESTED |
| NFR-LIMIT-PDF-07 | Native folder picker open | 600 s, then cancel | roots/constants.py (PICK_TIMEOUT) | desktop/test_bridge_client.py::test_picker_timeout_is_cancel |

### Search index

| ID | Requirement | Value | Defined at | Verified by |
|---|---|---|---|---|
| NFR-LIMIT-SRCH-01 | Largest file indexed (`--search-max-mb`) | 2 MB | config/defaults.py (DEFAULT_SEARCH_MAX_MB) | search/test_selection.py::test_caps_and_status |
| NFR-LIMIT-SRCH-02 | Files indexed | 100,000 | config/defaults.py (DEFAULT_SEARCH_MAX_FILES) | search/test_selection.py::test_changes_under_a_cap_avoid_a_full_replan |
| NFR-LIMIT-SRCH-03 | Total indexed size | 2048 MB | config/defaults.py (DEFAULT_SEARCH_MAX_TOTAL_MB) | search/test_selection.py::test_room_under_a_byte_cap_is_used_without_a_replan |
| NFR-LIMIT-SRCH-04 | Results: files / names / lines per file / chars per line | 50 / 20 / 5 / 300 | search/constants.py (MAX_FILES … LINE_CHARS) | api/test_security_and_api.py::test_search_features (partial) |
| NFR-LIMIT-SRCH-05 | Completion results / rows scanned | 50 / 20,000 | search/constants.py (MAX_COMPLETE, COMPLETE_SCAN) | search/test_complete.py::test_complete_scan_cap |
| NFR-LIMIT-SRCH-06 | Names per file / name length / word length | 500 / 64 / 40 | fs/names.py (MAX_PER_FILE, NAME_MAX, WORD_MAX) | search/test_complete.py::test_extract_caps_per_file |
| NFR-LIMIT-SRCH-08 | Build commit interval | 500 files / 4 MB | search/constants.py (BATCH_FILES, BATCH_BYTES) | UNTESTED |
| NFR-LIMIT-SRCH-09 | docx snippet budget per query | 2.0 s | search/constants.py (SNIPPET_BUDGET) | search/test_query.py::test_docx_snippets_from_cache_and_budget |
| NFR-LIMIT-SRCH-10 | Tombstone rebuild threshold | 5000 rows / 64 MB | search/constants.py (TOMBSTONE_REBUILD_MIN, TOMBSTONE_REBUILD_BYTES) | search/test_index_live.py::test_tombstones_rebuilt_when_too_many, ::test_tombstones_rebuilt_by_bytes_in_the_background |
| NFR-LIMIT-SRCH-11 | Re-plan throttle under a cap | 5.0 s | search/constants.py (REPLAN_INTERVAL) | search/test_selection.py::test_replans_are_throttled_and_off_the_change_handler |
| NFR-LIMIT-SRCH-12 | Retry after failed write | 60 s | search/constants.py (RETRY_INTERVAL) | search/test_index_live.py::test_failed_write_is_retried_on_a_later_change |
| NFR-LIMIT-SRCH-13 | Abandoned temp index swept after | 60 s | search/constants.py (TEMP_SWEEP_AGE) | search/test_storage.py::test_sweep_temp_removes_only_abandoned |
| NFR-LIMIT-SRCH-14 | SQLite busy timeout | 5.0 s | core/sqlite.py SQLITE_BUSY_TIMEOUT_S (search/db.py IndexDb._connect, search/builder.py IndexBuilder._check; seen/db.py SeenDB._conn) | UNTESTED |
| NFR-LIMIT-SRCH-15 | Index schema version (bump forces rebuild) | "5" | search/constants.py (SCHEMA_VERSION) | UNTESTED |

### Word documents

| ID | Requirement | Value | Defined at | Verified by |
|---|---|---|---|---|
| NFR-LIMIT-DOCX-01 | File size | 20 MB | docx/limits.py (DOCX_MAX); web/src/lib/changes/constants.ts (DOCX_MAX) | documents/test_docx_cache.py::test_api_docx_size_limit |
| NFR-LIMIT-DOCX-02 | Uncompressed zip total | 128 MB | docx/limits.py (UNCOMPRESSED_MAX) | documents/test_docx_package_limits.py::test_zip_bomb_refused |
| NFR-LIMIT-DOCX-03 | One XML part / all XML | 8 / 24 MB | docx/limits.py (XML_PART_MAX, XML_TOTAL_MAX) | documents/test_docx_package_limits.py::test_too_many_parts_and_large_xml, ::test_total_xml_limit |
| NFR-LIMIT-DOCX-04 | Indexing skips docs with more XML than | 12 MB | docx/limits.py (XML_TOTAL_BACKGROUND_MAX) | UNTESTED |
| NFR-LIMIT-DOCX-05 | Wait for a running conversion before 503 | 30 s | docx/limits.py (BUSY_TIMEOUT) | documents/test_docx_cache.py::test_busy_conversion_answers_503_and_indexing_has_its_own_lock |
| NFR-LIMIT-DOCX-06 | Compression ratio (members >1 MB) | 200 | docx/limits.py (RATIO_MAX, RATIO_MIN) | documents/test_docx_package_limits.py::test_zip_bomb_refused |
| NFR-LIMIT-DOCX-07 | Zip members | 10,000 | docx/limits.py (MEMBERS_MAX) | documents/test_docx_package_limits.py::test_too_many_parts_and_large_xml |
| NFR-LIMIT-DOCX-08 | One image / all images / count | 5 MB / 16 MB / 200 | docx/limits.py (IMAGE_MAX, IMAGES_TOTAL_MAX, IMAGES_COUNT_MAX) | documents/test_docx_package_limits.py::test_image_limits |
| NFR-LIMIT-DOCX-09 | HTML without images / markdown | 4 MB / 2 MB | docx/limits.py (HTML_MAX, MARKDOWN_MAX) | documents/test_docx_package_limits.py::test_truncation_at_a_block |
| NFR-LIMIT-DOCX-10 | Warnings kept | 20 | docx/limits.py (WARNINGS_MAX) | UNTESTED |

### PDF export and desktop bridge

| ID | Requirement | Value | Defined at | Verified by |
|---|---|---|---|---|
| NFR-LIMIT-PDF-01 | Page-ready / navigation timeouts | 45 s / 20 s | pdf/renderer.py (READY_TIMEOUT_MS, NAV_TIMEOUT_MS) | desktop/test_pdf_via_bridge.py::test_pdf_error_mapping (indirect) |
| NFR-LIMIT-PDF-02 | Headless Chrome idle close | 60 s | pdf/renderer.py (IDLE_CLOSE_S) | documents/test_pdf.py::test_idle_closer_closes_at_the_idle_deadline |
| NFR-LIMIT-PDF-03 | Paper / orientation / margins | a4, letter; portrait, landscape, auto; 18/16/16/16 mm | pdf/job.py (PAPERS, ORIENTATIONS, MARGINS_MM, MARGINS); web/src/lib/print/constants.ts (PAPER, MARGIN); desktop/src/constants/bridge.ts PAPERS, ORIENTATIONS | bridge/http.test.js::parsePdfRequest accepts the viewer's print page |
| NFR-LIMIT-PDF-04 | Stale Chrome profile swept after | 600 s | pdf/chrome.py (STALE_PROFILE_S) | documents/test_pdf.py::test_sweep_stale_profiles |
| NFR-LIMIT-PDF-05 | Bridge request / response | 1 MB / 512 MB | desktop/bridge.py (REQUEST_MAX, RESPONSE_MAX); desktop/src/constants/bridge.ts BODY_MAX | desktop/test_bridge_client.py::test_check_bridge; bridge/http.test.js::bridge refuses bad requests |
| NFR-LIMIT-PDF-06 | Extra time for the bridge PDF round trip | 60 s Python; 30 s Electron (shorter on purpose) | desktop/pdf.py (PDF_SLACK_S); desktop/src/constants/pdf.ts PRINT_SLACK_MS | bridge/within.test.js::within: settles, times out, never leaks |

### Git

| ID | Requirement | Value | Defined at | Verified by |
|---|---|---|---|---|
| NFR-LIMIT-GIT-01 | Timeout per call / status | 10 s / 20 s | git/constants.py (GIT_TIMEOUT, STATUS_TIMEOUT) | git/test_status.py::test_timeout_kills_git, ::test_status_timeout_is_an_error_not_a_crash |
| NFR-LIMIT-GIT-02 | Detection timeout / retry | 5 s / 30 s | git/constants.py (DETECT_TIMEOUT, DETECT_RETRY_S) | git/test_detect.py::test_detection_timeout_is_retried_after_a_backoff |
| NFR-LIMIT-GIT-03 | stdout / stderr per call | 32 MB / 64 KB | git/constants.py (OUTPUT_MAX, STDERR_MAX) | git/test_status.py::test_output_limit |
| NFR-LIMIT-GIT-04 | Status entries / cache | 5000 / 1.5 s | git/constants.py (STATUS_MAX_ENTRIES, STATUS_CACHE_S) | UNTESTED |
| NFR-LIMIT-GIT-05 | New files whose lines are counted | 1000 | git/constants.py (COUNT_MAX_FILES) | UNTESTED |
| NFR-LIMIT-GIT-06 | Blame chunk default / max | 2000 / 5000 lines | git/constants.py (BLAME_CHUNK, BLAME_MAX_CHUNK); web/src/components/git/blame-view.tsx (CHUNK) | git/test_blob_blame.py::test_blame |
| NFR-LIMIT-GIT-07 | Concurrent git per root | 4 | git/constants.py (CONCURRENCY) | UNTESTED |
| NFR-LIMIT-GIT-08 | Bytes sniffed for binary | 8000 | git/constants.py (BINARY_SNIFF); git/blob.py (looks_binary) | UNTESTED |
| NFR-LIMIT-GIT-09 | Ignored-file query timeout full / scoped | 10 s / 5 s | hiding/limits.py (IGNORED_TIMEOUT, SCOPED_TIMEOUT) | UNTESTED |
| NFR-LIMIT-GIT-10 | Scopes before one full query | 200 | hiding/limits.py (SCOPED_MAX) | UNTESTED |
| NFR-LIMIT-GIT-11 | Tracked paths kept / timeout / refresh gap | 200,000 / 10 s / 5 s | hiding/limits.py (TRACKED_MAX, TRACKED_TIMEOUT, TRACKED_EVERY_S) | hiding/test_tracked.py::test_new_commit_shows_after_pass |
| NFR-LIMIT-GIT-12 | Wait after `.git/index` write | 1.0 s | watch/watcher.py (INDEX_SETTLE_S) | hiding/test_misc_regressions.py::test_index_change_refreshes_tracked |

### Hidden files

| ID | Requirement | Value | Defined at | Verified by |
|---|---|---|---|---|
| NFR-LIMIT-HID-01 | Entries per `/api/hidden` | 2000 | hiding/limits.py (HIDDEN_LIST_MAX); web/src/lib/hiding/constants.ts (HIDDEN_CHILDREN_CAP) | hiding/test_hidden_listing.py::test_hidden_listing; hiding/hidden-tree.test.ts::the caps in the dialog's notes match the server's limits |
| NFR-LIMIT-HID-02 | Git refresh for listings | ≤ once per 5 s | hiding/limits.py (LISTING_EVERY_S) | hiding/test_git_toggle.py::test_items_queries_git_throttled |
| NFR-LIMIT-HID-03 | File count cap | 10,000 | hiding/limits.py (COUNT_CAP) | hiding/test_tree_listing.py::test_count_cap |
| NFR-LIMIT-HID-04 | Count budget: entries / time | 100,000 / 1.5 s | hiding/limits.py (COUNT_BUDGET_ENTRIES, COUNT_BUDGET_S) | hiding/test_tree_listing.py::test_count_budget_null |
| NFR-LIMIT-HID-05 | Paths per count request | 50 (web batches of 50) | hiding/limits.py (COUNT_PATHS_MAX); hiding/routes.py (hiding_count); web/src/lib/hiding/constants.ts (COUNT_BATCH) | UNTESTED |
| NFR-LIMIT-HID-06 | Rules per folder / rule length / adds per update | 500 / 512 / 100 | hiding/limits.py (MAX_RULES, MAX_RULE_LEN, MAX_ADD) | hiding/test_gate.py::test_limits, ::test_bad_updates |
| NFR-LIMIT-HID-07 | Paths per update / stored choices / reported applied | 500 / 5000 / 1000 | hiding/limits.py (MAX_PATHS, MAX_CHOICES, APPLIED_MAX) | hiding/test_gate.py::test_limits |
| NFR-LIMIT-HID-08 | Rows from `/api/hiding/items` | 5000 | hiding/limits.py (ITEMS_MAX); web/src/lib/hiding/constants.ts (HIDDEN_LIST_CAP) | hiding/test_tree_listing.py::test_items_cap; hiding/hidden-tree.test.ts::the caps in the dialog's notes match the server's limits |
| NFR-LIMIT-HID-09 | Update waits for the tree / skips above | 20 ms / 10,000 items | hiding/limits.py (SETTLE_WAIT_S, SETTLE_WAIT_ITEMS) | hiding/test_builtins_choices.py::test_update_answers_before_a_big_scan |

### Watcher and backstop

| ID | Requirement | Value | Defined at | Verified by |
|---|---|---|---|---|
| NFR-LIMIT-WATCH-01 | Directory / full pass, local | 300 s / 1800 s | watch/mounts.py (DEFAULT_RESCAN_S, DEFAULT_FULL_RESCAN_S) | watch/test_intervals_mounts.py::test_backstop_intervals_defaults_and_remote |
| NFR-LIMIT-WATCH-02 | Directory / full pass, network volume | 60 s / 600 s | watch/mounts.py (REMOTE_RESCAN_S, REMOTE_FULL_RESCAN_S, REMOTE_FS, MOUNT_CMD, MOUNT_TIMEOUT_S, mount_type) | watch/test_intervals_mounts.py::test_backstop_intervals_defaults_and_remote |
| NFR-LIMIT-WATCH-03 | Directory / full pass, watcher down | 30 s / 300 s | watch/reconciler.py (DEGRADED_RESCAN_S, DEGRADED_FULL_RESCAN_S) | watch/test_watch_loop.py::test_watcher_down_shortens_the_directory_pass |
| NFR-LIMIT-WATCH-04 | Wake check / clock jump | 60 s / 30 s | watch/reconciler.py (WAKE_CHECK_S, WAKE_JUMP_S) | watch/test_intervals_mounts.py::test_wake_or_clock_jump_triggers_a_pass |
| NFR-LIMIT-WATCH-05 | Idle pause after last request | 600 s | watch/reconciler.py (ACTIVE_WINDOW_S) | watch/test_intervals_mounts.py::test_timers_pause_without_clients_and_resume |
| NFR-LIMIT-WATCH-06 | Full pass after watcher start | 3 s | watch/watcher.py (WATCH_SETTLE_S) | watch/test_watch_loop.py::test_watcher_that_stays_up_keeps_its_full_pass_request |
| NFR-LIMIT-WATCH-07 | Watcher restart backoff | 1, 2, 4 … 600 s | watch/watcher.py (WATCH_RETRY_MAX_S, watch_loop) | UNTESTED |
| NFR-LIMIT-WATCH-08 | watchfiles debounce / step | 400 / 100 ms | watch/watcher.py (WATCH_STEP_MS, watch_loop) | UNTESTED |
| NFR-LIMIT-WATCH-09 | Big batch; then dir / full pass; full-pass gap | 2000 paths; 2 s / 10 s; 60 s | watch/watcher.py (BIG_BATCH, BIG_BATCH_DELAY_S); watch/reconciler.py (BIG_BATCH_FULL_DELAY_S, BIG_BATCH_FULL_GAP_S, Reconciler.request_full_after_burst) | watch/test_watch_loop.py::test_large_batch_requests_a_directory_pass_then_a_full_one |
| NFR-LIMIT-WATCH-10 | Untrusted recent dir / clock skew | 3 s / 60 s | tree/entries.py (RACY_NS, FUTURE_SKEW_NS) | watch/test_reconciler.py::test_dir_sig_racy_window |
| NFR-LIMIT-WATCH-11 | Pass pacing | 2 ms sleep every 512 stats | tree/entries.py (PACE_EVERY, PACE_SLEEP_S) | watch/test_reconciler.py::test_large_directory_pass_with_one_create_is_cheap |
| NFR-LIMIT-WATCH-12 | SSE ping / shutdown grace | 15 s / 1 s | api/events.py (GET /api/events) | UNTESTED |

### Process lifecycle

| ID | Requirement | Value | Defined at | Verified by |
|---|---|---|---|---|
| NFR-LIMIT-PROC-01 | Desktop server graceful / hard exit on stdin EOF | 2 s / 3 s | desktop/server.py (HARD_EXIT_S, GRACEFUL_S) | desktop/test_ready_and_shutdown.py::test_ready_line_pick_and_stdin_eof |
| NFR-LIMIT-PROC-02 | Electron: wait for READY / stop grace / SIGTERM grace | 30 s / 5 s / 2 s | desktop/src/constants/server.ts READY_TIMEOUT_MS, STOP_GRACE_MS, TERM_GRACE_MS | E2E smoke only |
| NFR-LIMIT-PROC-03 | Desktop server log rotation | 5 MB | desktop/src/constants/server.ts SERVER_LOG_MAX_BYTES | UNTESTED |
| NFR-LIMIT-PROC-04 | Default port | 8765 | config/defaults.py (DEFAULT_PORT) | UNTESTED |
| NFR-LIMIT-PROC-05 | uvicorn graceful shutdown (CLI) | 3 s | cli.py (main) | UNTESTED |

### Web client

| ID | Requirement | Value | Defined at | Verified by |
|---|---|---|---|---|
| NFR-LIMIT-WEB-01 | Highlighting cut-off (code → text viewer; JSON/markdown lose colour) | 300 KB | web/src/lib/highlight/constants.ts (HIGHLIGHT_MAX_BYTES) | UNTESTED |
| NFR-LIMIT-WEB-04 | Prefetch: max size / kinds / concurrency | 300 KB; markdown, mermaid, code, json; 2 | web/src/lib/files/cache/constants.ts (PREFETCH_MAX_BYTES, PREFETCH_CONCURRENCY); web/src/lib/files/file-cache.ts (queue, CONTENT_KINDS) | files/cache/prefetch-queue.test.ts::PrefetchQueue runs at most… |
| NFR-LIMIT-WEB-05 | Hover before prefetch | 80 ms (mousedown at once) | web/src/lib/files/constants.ts (HOVER_DWELL_MS); web/src/components/tree/file-link.tsx (prefetchHandlers) | UNTESTED |
| NFR-LIMIT-WEB-07 | Highlight plan: first lines / context / slice / chunk | 100 / 50 / 8 ms / 10-2000 lines | web/src/lib/highlight/constants.ts (FIRST_LINES … CHUNK_MAX_LINES); web/src/lib/highlight/highlight-plan.ts (nextChunkLines) | highlight/highlight-plan.test.ts (3) |
| NFR-LIMIT-WEB-08 | Grammars warmed at idle | python, typescript, tsx, markdown, json …; 3 s idle timeout | web/src/lib/highlight/warm-samples.ts (WARM_SAMPLES); web/src/lib/highlight/constants.ts (WARM_IDLE_TIMEOUT_MS, WARM_IDLE_FALLBACK_MS); web/src/lib/highlight/warm.ts (warmHighlighter) | UNTESTED |
| NFR-LIMIT-WEB-09 | afterPaint idle timeout / fallback | 300 / 16 ms | web/src/lib/util/scheduling.ts (AFTER_PAINT_TIMEOUT_MS) (FRAME_MS in lib/constants/layout.ts) | UNTESTED |
| NFR-LIMIT-WEB-10 | Text viewer chunk / max / auto-loads on change / find reads | 256 KB / 1 MB / 4 / 32 MB | web/src/components/viewers/text/constants.ts (CHUNK, AUTO_CHANGE_LOADS, FIND_TEXT_MAX); web/src/lib/markdown/text-segments.ts (MAX_CHUNK) | markdown/text-segments.test.ts::text segments: gaps… (MAX_CHUNK only) |
| NFR-LIMIT-WEB-11 | Find: max matches / budget / worker timeout / main-thread max / worker idle | 5000 / 400 ms / 2000 ms / 1 MB / 30 s | web/src/lib/find/constants.ts (FIND_MAX_MATCHES, FIND_BUDGET_MS, FIND_HARD_TIMEOUT_MS, MAIN_THREAD_MAX); web/src/lib/workers/constants.ts (WORKER_IDLE_MS) | find/core.test.ts::cap…, ::budget…; find/run.test.ts::runFind… |
| NFR-LIMIT-WEB-12 | Find debounce typing / change; wrap cue / SR announce; early-open window | 120 / 60 ms; 1200 / 500 ms; 3000 ms | web/src/components/find/use-find.ts (TYPE_DELAY_MS, CHANGE_DELAY_MS); web/src/components/find/find-bar.tsx (WRAP_CUE_MS, ANNOUNCE_MS); web/src/components/find/find-controller.tsx (EARLY_MS) | UNTESTED |
| NFR-LIMIT-WEB-13 | Menu echo window | 400 ms | web/src/lib/find/constants.ts (MENU_ECHO_MS) | find/keys.test.ts::menu echo… |
| NFR-LIMIT-WEB-14 | Find seed length | 200 | web/src/lib/find/constants.ts (SEED_MAX) | find/keys.test.ts::seedFromSelection… |
| NFR-LIMIT-WEB-15 | Diff timeout / sync max / sync timeout / word-diff max / block-diff max | 1000 ms / 256K chars / 40 ms / 4000 / 2M | web/src/lib/diff/constants.ts (DIFF_TIMEOUT_MS, SYNC_MAX_CHARS, SYNC_TIMEOUT_MS, WORD_DIFF_MAX_CHARS, BLOCK_DIFF_MAX_CHARS) | diff/line-diff.test.ts::maxEditLength gives up; diff/line-marks.test.ts::huge diffs… |
| NFR-LIMIT-WEB-16 | Removed lines kept inline | 500 | web/src/lib/diff/constants.ts (REMOVED_KEEP_LINES) | diff/line-marks.test.ts::removed lines kept for the inline view are capped |
| NFR-LIMIT-WEB-17 | Change tracking text / docx | 2 MB / 20 MB | web/src/lib/changes/change-rules.ts (CONTENT_MAX); web/src/lib/changes/constants.ts (DOCX_MAX) | changes/change-rules.test.ts::tracked kinds… |
| NFR-LIMIT-WEB-18 | Outline max bytes / budget / worker idle | 2 MB / 1500 ms / 30 s | web/src/lib/outline/constants.ts (OUTLINE_MAX_BYTES, OUTLINE_BUDGET_MS); web/src/lib/workers/constants.ts (WORKER_IDLE_MS) | outline/worker-client.test.ts |
| NFR-LIMIT-WEB-19 | Completion name limit | 50 | web/src/lib/edit/complete.ts (NAME_LIMIT) | edit/complete.test.ts::NameCache does not narrow a result cut by the limit |
| NFR-LIMIT-WEB-20 | Seen keepalive body | 60 KiB | web/src/lib/changes/constants.ts (KEEPALIVE_MAX) | changes/seen-store.test.ts::keepalive… |
| NFR-LIMIT-WEB-21 | Basket lines per item | 60 | web/src/lib/review/basket-item.ts (ITEM_MAX_LINES) | review/basket-item.test.ts::clipLines… |
| NFR-LIMIT-WEB-22 | What's new summary concurrency / feed diff timeout | 3 / 200 ms | web/src/lib/changes/constants.ts (FEED_CONCURRENCY, FEED_DIFF_TIMEOUT_MS); web/src/hooks/changes/use-changes-source.ts (useChangesSource) | changes/whats-new.test.ts::loader: bounded concurrency… |
| NFR-LIMIT-WEB-23 | Changes refetch gap / retry | 2000 / 3000 ms | web/src/lib/changes/constants.ts (CHANGES_REFETCH_GAP_MS, CHANGES_RETRY_MS); web/src/hooks/changes/use-file-changes.ts (useFileChanges) | UNTESTED |
| NFR-LIMIT-WEB-24 | Own-write echo ignore / in-flight window | 30 s / 10 s | web/src/lib/changes/constants.ts (OWN_WRITE_TTL_MS, IN_FLIGHT_MS); web/src/hooks/changes/own-writes.ts (useOwnWrites); web/src/hooks/changes/seen-sync.ts (useSeenSync.resync) | UNTESTED |
| NFR-LIMIT-WEB-25 | Git status debounce / poll | 700 ms / 30 s | web/src/components/git/git-context.tsx (CHANGE_DEBOUNCE_MS, POLL_MS) | UNTESTED |
| NFR-LIMIT-WEB-26 | SSE reconnect backoff | min(30 s, 1 s × 2^n) | web/src/hooks/use-events.ts (SSE_RETRY_BASE_MS, SSE_RETRY_MAX_MS, useEvents.connect) | UNTESTED |
| NFR-LIMIT-WEB-27 | Hidden dialog page / reload debounce / count retry | 200 / 300 ms / 500 ms × 5 | web/src/lib/hiding/constants.ts (HIDDEN_PAGE, RELOAD_DEBOUNCE_MS, COUNT_RETRY_MS, COUNT_TRIES) | UNTESTED |
| NFR-LIMIT-WEB-28 | Hiding API path batch / own-echo / optimistic max | 200 / 3000 ms / 15 s | web/src/lib/hiding/constants.ts (PATH_BATCH, OWN_ECHO_MS, OPTIMISTIC_MAX_MS) | UNTESTED |
| NFR-LIMIT-WEB-29 | Data table overscan / row height / column width | 20 / 37 px / 40-512 px | web/src/lib/layout/table-layout.ts (OVERSCAN, ROW_HEIGHT, MAX_COL, MIN_COL) | layout/virtual-rows.test.ts |
| NFR-LIMIT-WEB-30 | JSON tree page / TOC row step / diff context | 100 / 500 / 3 lines | web/src/components/viewers/json/json-node.tsx (PAGE); web/src/lib/outline/toc.ts (TOC_ROWS_STEP); web/src/components/diff/diff-view.tsx (CONTEXT); web/src/lib/diff/constants.ts (CONTEXT_LINES) | diff/line-diff.test.ts::collapseContext keeps context around changes |
| NFR-LIMIT-WEB-31 | Panel widths | sidebar 320 (192-640, ≤50%); TOC 240 (160-448, ≤35%); content ≥480; step 16 (Shift 64) | web/src/lib/layout/panel-size.ts (PanelSpec … KEY_STEP_BIG) | layout/panel-size.test.ts |
| NFR-LIMIT-WEB-32 | Pan-zoom min / max / step | 0.1 / 8 / 1.25 | web/src/hooks/use-pan-zoom.ts (MIN_ZOOM, MAX_ZOOM, ZOOM_STEP) | UNTESTED |
| NFR-LIMIT-WEB-33 | Sticky scroll quiet / max; highlight ranges / debounce | 2500 / 15000 ms; 2000 / 120 ms | web/src/lib/layout/constants.ts (STICKY_QUIET_MS, STICKY_MAX_MS); web/src/lib/layout/sticky-scroll.ts (stickyScroll); web/src/hooks/use-highlight.ts (MAX_HIGHLIGHT_RANGES, HIGHLIGHT_APPLY_DEBOUNCE_MS, collectRanges.tryTerms, useHighlight.obs) | UNTESTED |
| NFR-LIMIT-WEB-34 | Mobile breakpoint | 768 px | web/src/hooks/use-mobile.ts (MOBILE_BREAKPOINT) | UNTESTED |
| NFR-LIMIT-WEB-35 | Scroll offset below the sticky header: change marks / headings | 96 px (6rem) / 72 px (4.5rem) | web/src/lib/constants/layout.ts (CHANGE_SCROLL_OFFSET_PX); web/src/lib/layout/constants.ts (STICKY_OFFSET_PX); web/src/styles/scroll-offsets.css (--change-scroll-offset, --heading-scroll-offset) | layout/scroll-offsets.test.ts (both) |

### Constants duplicated across server, web and desktop

No shared source and no test that the copies agree. Change both sides together.

| ID | Requirement | Value | Defined at | Verified by |
|---|---|---|---|---|
| NFR-LIMIT-DUP-01 | `CONTENT_MAX` | 2 MB | readers/text.py (CONTENT_MAX); web/src/lib/changes/change-rules.ts (CONTENT_MAX) | changes/change-rules.test.ts (client copy only) |
| NFR-LIMIT-DUP-02 | `DOCX_MAX` | 20 MB | docx/limits.py (DOCX_MAX); web/src/lib/changes/constants.ts (DOCX_MAX) | changes/change-rules.test.ts (client copy only) |
| NFR-LIMIT-DUP-03 | `EDIT_MAX_BYTES` | 2 MB | config/defaults.py (EDIT_MAX_BYTES); web/src/lib/edit/constants.ts (EDIT_MAX_BYTES) | UNTESTED |
| NFR-LIMIT-DUP-04 | `PAGE_OFFSET_MAX` | 10^12 | readers/table.py (PAGE_OFFSET_MAX); web/src/lib/layout/table-pager.ts (PAGE_OFFSET_MAX) | UNTESTED |
| NFR-LIMIT-DUP-05 | Deny and ignore lists | see NFR-SEC-09 | config/defaults.py (DEFAULT_DENY, ENV_DENY, DEFAULT_DENY_EXCEPT, DEFAULT_IGNORE); web/src/lib/edit/name-rules.ts (DEFAULT_DENY, DEFAULT_DENY_EXCEPT, DEFAULT_IGNORE) | UNTESTED (agreement) |
| NFR-LIMIT-DUP-06 | PDF margins | 18/16/16/16 mm | pdf/job.py (MARGINS_MM); web/src/lib/print/constants.ts (PAPER, MARGIN) | UNTESTED |
| NFR-LIMIT-DUP-07 | Paper and orientation sets | a4, letter; portrait, landscape, auto | pdf/job.py (PAPERS, ORIENTATIONS); desktop/src/constants/bridge.ts PAPERS, ORIENTATIONS | UNTESTED |
| NFR-LIMIT-DUP-08 | `MAX_ADD` | 100 | hiding/limits.py (MAX_ADD); web/src/lib/hiding/constants.ts (ADD_BATCH) | UNTESTED |
| NFR-LIMIT-DUP-09 | `COUNT_PATHS_MAX` | 50 | hiding/limits.py (COUNT_PATHS_MAX); web/src/lib/hiding/constants.ts (COUNT_BATCH) | UNTESTED |
| NFR-LIMIT-DUP-10 | Chunk cap | 1 MB | readers/text.py (CHUNK_MAX); web/src/lib/markdown/text-segments.ts (MAX_CHUNK) | markdown/text-segments.test.ts::text segments: gaps… (web value only) |
| NFR-LIMIT-DUP-11 | Blame chunk | 2000 | git/constants.py (BLAME_CHUNK); web/src/components/git/blame-view.tsx (CHUNK) | UNTESTED |
| NFR-LIMIT-DUP-12 | Desktop event names and details | pick-folder, find, command | desktop/src/shared/contract.ts; web/src/lib/desktop/contract.ts (byte-identical copy); web listeners (FR-DESK-NAV-02) | contract.test.js::FR-DESK-NAV-02; desktop-contract.test.ts::FR-DESK-NAV-02; shared/page-events.test.js |

## Security

The behaviours are in the functional list (FR-SEC-*, FR-HIDE-*, FR-EDIT-11,
FR-GIT-07, FR-READ-09, FR-DESK-SEC-*); these are the invariants a refactor must
not weaken.

| ID | Requirement | Value | Defined at | Verified by |
|---|---|---|---|---|
| NFR-SEC-01 | Loopback bind only, no host option | 127.0.0.1 | config/defaults.py (HOST); cli.py (main, _run_desktop) | api/test_security_and_api.py::test_headers_hosts_methods |
| NFR-SEC-02 | Loopback Host and forwarded hosts only | 127.0.0.1, localhost | api/constants.py (ALLOWED_HOSTS); api/security.py (forwarded_hosts_ok); api/app.py (create_app) | api/test_security_and_api.py::test_headers_hosts_methods; fs/test_path_edge_cases.py::test_forwarded_host_checked |
| NFR-SEC-03 | GET/HEAD only outside the four gated prefixes | 405 otherwise | api/constants.py (READ_METHODS); api/security.py (SecurityMiddleware) | api/test_security_and_api.py::test_headers_hosts_methods; git/test_status.py::test_cross_site_and_methods |
| NFR-SEC-04 | CSP, no-referrer, nosniff on every response | | api/constants.py (CSP, SECURITY_HEADERS); api/security.py (SecurityMiddleware.__call__) | api/test_security_and_api.py::test_headers_hosts_methods, ::test_static_ui_mounted_after_api |
| NFR-SEC-05 | SVG sandboxed, PDF locked-down CSP | | api/constants.py (SVG_CSP, PDF_CSP); api/file_routes.py (GET /api/raw) | api/test_security_and_api.py::test_kinds_and_raw |
| NFR-SEC-06 | Edit token 32 random bytes per root app, constant-time compare; root token per launch | | edit/editor.py (Editor.__init__); api/gates.py (TokenGate.caller_refusal, EditGate._refusal, RootGate) | api/test_edit_disabled_and_auth.py::test_auth; roots/test_gate.py::test_gate |
| NFR-SEC-07 | Same-site check for tokens, reveal, pdf, git, hiding | Sec-Fetch-Site + Origin | api/security.py (same_site_request); api/deps.py (require_same_site) | documents/test_pdf.py::test_pdf_refuses_cross_site_requests; documents/test_docx_cache.py::test_pdf_export_accepts_docx_only_same_site |
| NFR-SEC-08 | Editing default: on from the CLI, off in `Settings` unless set (tests and embedders start read-only) | `allow_edit: bool = False` | config/settings.py (Settings.allow_edit); config/cli_args.py (build_parser) | api/test_edit_disabled_and_auth.py::test_disabled_by_default, ::test_cli_edit_default_and_read_only |
| NFR-SEC-09 | Deny list and template exemptions | `.env`, `.env.*`, `*.pem`, `*.key`; not `.env*.example/.sample/.template` | config/defaults.py (DEFAULT_DENY, ENV_DENY, DEFAULT_DENY_EXCEPT); web/src/lib/edit/name-rules.ts (DEFAULT_DENY, DEFAULT_DENY_EXCEPT) | api/test_deny.py::test_denied_refused_everywhere, ::test_custom_deny_and_no_default |
| NFR-SEC-10 | Denied files only with `reveal=1`; `--no-reveal` turns it off | | config/settings.py (Settings.allow_reveal) | hiding/test_tree_listing.py::test_items_no_deny_with_no_reveal; edit/test_env_edit.py::test_env_edit_needs_reveal_and_editing |
| NFR-SEC-11 | Always-hidden names | `.git`, `.deltadeck-tmp-*`, `.ldv-tmp-*` | fs/verdict.py (ALWAYS_HIDDEN) | api/test_security_and_api.py::test_ignore_list; hiding/test_tree_listing.py::test_count_skips_git_dir |
| NFR-SEC-12 | No symlink escapes; swap races refused | O_NOFOLLOW, dir fds | fs/fsops.py (O_DIR, O_NOFOLLOW) | edit/test_edit_safety.py::test_symlinks_refused; edit/test_edit_integrity.py::test_symlink_swap_race_never_writes_outside; fs/test_paths.py::test_outside_symlinks_absent_from_tree_and_search |
| NFR-SEC-13 | Traversal, bad names, disguising Unicode refused | | edit/constants.py (DISGUISE, UNSAFE_UPLOAD) | edit/test_edit_safety.py::test_traversal_and_bad_names; fs/test_path_edge_cases.py::test_long_s_does_not_bypass_deny |
| NFR-SEC-14 | Never write inside the root when the data dir overlaps | read-only | config/settings.py (Settings.data_dir_overlaps_root … Settings.validate); edit/editor.py (Editor.__init__) | api/test_edit_disabled_and_auth.py::test_data_dir_inside_root_refused; roots/test_switcher.py::test_root_holding_data_dir_opens_read_only |
| NFR-SEC-15 | Private files and dirs | files 0600, dirs 0700 (server data; desktop settings and logs) | core/atomic.py write_json_atomic (private); seen/db.py (SeenDB._conn); search/storage.py try_lock; search/db.py (IndexDb._open_data); search/schema.py prepare_file; edit/recovery/history.py (History.__init__, History.save); desktop/src/storage/json-file.ts writeJson; desktop/src/storage/paths.ts ensureDataDir; desktop/src/server/server-log.ts openLog; desktop/src/constants/fs.ts | roots/test_switcher.py::test_state_file_malformed_and_mode; hiding/test_persistence.py::test_saved_in_the_data_dir_only |
| NFR-SEC-16 | No telemetry, no outside calls; PDF Chrome aborts non-viewer requests | docs/openapi off | api/routing.py (new_app); api/app.py (create_app); pdf/chrome.py (CHROME_ARGS); pdf/guards.py (make_route_guard) | documents/test_pdf.py::test_route_guard_aborts_external_requests, ::test_same_origin |
| NFR-SEC-17 | Git in an untrusted repo runs nothing from it | no shell, scrubbed env, safe `-c` config, min 2.32 | git/constants.py (GIT_MIN_VERSION, SAFE_CONFIG, FILTER_KEY … EMPTY_TREE); git/exe.py (base_env) | git/test_status.py::test_malicious_config_does_not_run, ::test_worktree_attributes_assign_no_filter, ::test_never_writes_inside_the_repo |
| NFR-SEC-18 | docx: no DTD/entities; HTML allow-listed on the server and again in the browser | | docx/package.py (_DECL); docx/sanitize.py (BLOCK_TAGS … _CTRL); web/src/lib/markdown/docx-hast.ts (DATA_IMAGE, SAFE_HREF, DOCX_SCHEMA) | documents/test_docx_package_limits.py::test_entity_declarations_refused, documents/test_docx_sanitize.py::test_sanitizer_strips_dangerous_markup; markdown/docx-hast.test.ts |
| NFR-SEC-19 | Markdown raw HTML sanitised; external images never fetched | rehype-sanitize default schema | web/src/components/viewers/markdown/md-image.tsx (MdImage); web/src/components/viewers/markdown/markdown-components.tsx (MarkdownMarkup) | UNTESTED |
| NFR-SEC-20 | Electron renderer lockdown | sandbox, contextIsolation, no node, webSecurity, loopback DNS, no remote debugging, guarded navigation/popups/permissions | desktop/src/security/hardening.ts | E2E-dev (webPreferences only) |
| NFR-SEC-21 | Electron fuses | RunAsNode, NODE_OPTIONS, inspect off; asar integrity; asar only | desktop/scripts/after-pack.js (FUSES) | UNTESTED |
| NFR-SEC-22 | Desktop page events and bridge accept only known values | closed lists; bridge token 64 hex, no Origin | desktop/src/shared/page-events.ts, shared/contract.ts; desktop/src/bridge/http.ts | shared/page-events.test.js; bridge/http.test.js::bridge refuses bad requests |
| NFR-SEC-23 | Desktop server exits without bridge env; never imports Playwright | | desktop/__init__.py; cli.py (main) | desktop/test_ready_and_shutdown.py::test_desktop_without_bridge_env_exits, ::test_desktop_never_imports_playwright |
| NFR-SEC-24 | Installer verifies sha256 before installing | SHA256SUMS.txt | install.sh (asset_suffix … fetch_release) | UNTESTED |

## Reliability

| ID | Requirement | Value | Defined at | Verified by |
|---|---|---|---|---|
| NFR-REL-01 | Atomic saves | temp (O_EXCL, no follow, 0600), fsync, rename, dir fsync | edit/editor.py (Editor._atomic_write); core/hashing.py copy_hashed | edit/test_edit_ops.py::test_save_atomic_conflict_history, ::test_atomic_write_failure_leaves_no_temp |
| NFR-REL-02 | No lost updates | `base_sha256` mismatch / exists / gone → 409 with current state | edit/ops.py (FileOps.save); edit/models.py (SaveBody.base_sha256) | edit/test_edit_ops.py::test_save_atomic_conflict_history |
| NFR-REL-03 | Exclusive renames re-checked under race | renamex / renameat2 | fs/fsops.py (_RENAME_EXCL_DARWIN, _RENAME_NOREPLACE_LINUX); edit/ops.py (FileOps.move) | edit/test_edit_ops.py::test_case_only_rename, ::test_history_follows_move |
| NFR-REL-04 | Recoverable deletes and overwrites | history (50/file), trash, audit; cross-device copy + fsync + remove | fs/fsops.py (move_any, tree_stats) | edit/test_edit_ops.py::test_delete_restore_purge; edit/test_edit_integrity.py::test_recovery_store_is_per_root |
| NFR-REL-05 | State and settings JSON atomic | | core/atomic.py write_json_atomic; config/state.py save_state; desktop/src/storage/json-file.ts writeJson | roots/test_switcher.py::test_state_file_malformed_and_mode |
| NFR-REL-06 | Malformed state and prefs fall back to defaults | | config/state.py (_state_path, load_state, save_state); core/atomic.py read_json_dict; hiding/prefs.py (hiding_disabled_reason … save_prefs); desktop/src/storage/json-file.ts readJson; desktop/src/storage/settings.ts loadSettings | hiding/test_persistence.py::test_prefs_survive_a_restart_and_stale_or_bad_files, ::test_migrate_v1 |
| NFR-REL-07 | Missed watcher events are caught | restart with backoff; directory and full passes | watch/watcher.py (watch_loop); watch/reconciler.py (Reconciler); tree/backstop.py (TreeBackstop) | watch/test_reconciler.py::test_directory_pass_catches_create_delete_rename_and_moves, watch/test_watch_loop.py::test_watch_loop_restarts_after_error_and_requests_full_pass |
| NFR-REL-08 | Search index degrades, never blocks | retry writes, rebuild on corruption, temp/memory fallback | search/constants.py (RETRY_INTERVAL, TEMP_PREFIX); search/db.py (IndexDb._begin … IndexDb._write_failed); search/maintenance.py (IndexMaintenance._read) | search/test_index_live.py::test_failed_write_is_retried_on_a_later_change, search/test_storage.py::test_corruption_while_running_resets, ::test_symlinked_db_is_not_followed |
| NFR-REL-09 | Unsaved edits are never dropped silently | beforeunload in browser and Electron | web/src/hooks/shell/use-unsaved-guard.ts (useUnsavedGuard: useWindowEvent beforeunload); desktop/src/app/unload-prompt.ts | desktop/test/app/unload-prompt.test.js::FR-DESK-WIN-06 (Electron); browser UNTESTED |
| NFR-REL-10 | No orphan server processes | stdin EOF exits the server; Electron escalates to SIGKILL | desktop/server.py (_stdin_eof, start_stdin_watchdog); desktop/src/server/server-process.ts stop | desktop/test_ready_and_shutdown.py::test_ready_line_pick_and_stdin_eof; E2E (assertServerGone) |
| NFR-REL-11 | Git timeouts are errors, not crashes | | git/process.py (run_git); core/proc.py run_capped | git/test_status.py::test_status_timeout_is_an_error_not_a_crash |
| NFR-REL-12 | Busy docx conversion answers 503, not a hang | 30 s | docx/limits.py (BUSY_TIMEOUT) | documents/test_docx_cache.py::test_busy_conversion_answers_503_and_indexing_has_its_own_lock |
| NFR-REL-13 | A stale upsert never drops a fresh row | | tree/entries.py (Entry) | fs/test_path_edge_cases.py::test_stale_upsert_does_not_drop_fresh_row |
| NFR-REL-14 | Seen keeps the record on a full disk | older snapshots dropped first | seen/db.py (SeenDB); seen/digest.py (text_if_digest, docx_text_if_digest); core/sqlite.py is_disk_full | seen/test_db.py::test_disk_full_keeps_the_record |
| NFR-REL-15 | Hung PDF renderer cannot wedge export | crashed and destroyed before Python's deadline | desktop/src/bridge/within.ts; desktop/src/bridge/pdf-render.ts renderOne (finally) | bridge/within.test.js::within…; E2E-dev (hung page) |

## Accessibility

| ID | Requirement | Value | Defined at | Verified by |
|---|---|---|---|---|
| NFR-A11Y-01 | Find results announced | `role=status aria-live=polite` (sr-only) | web/src/components/find/find-bar.tsx (FindBar) | UNTESTED |
| NFR-A11Y-02 | Live regions for editor status, file operations, table pager | aria-live | web/src/components/editor/editor-toolbar.tsx (EditorToolbar); web/src/components/editor/file-ops/name-dialog.tsx (NameDialog); web/src/components/viewers/table/table-pager.tsx | UNTESTED |
| NFR-A11Y-03 | Hidden files dialog is a keyboard ARIA tree | tree / treeitem, roving tabindex | web/src/components/hiding/row-tree.tsx (RowTree); web/src/lib/hiding/hidden-tree.ts (keysOf, findNode) | UNTESTED |
| NFR-A11Y-04 | Status and alert roles | change banner `role=status`; alerts `role=alert` | web/src/components/changes/change-banner.tsx (ChangeBanner); web/src/components/ui/alert.tsx (Alert); web/src/components/editor/editor-banners.tsx (ConflictAlert) | UNTESTED |
| NFR-A11Y-05 | Focus returns to the trigger after overlays | | web/src/lib/layout/return-focus.ts (OVERLAY) | UNTESTED |
| NFR-A11Y-06 | Resize handles keyboard operable | arrows 16 px, Shift 64, Home/End, Enter resets; `role=separator`, aria-valuenow | web/src/lib/layout/panel-size.ts (KEY_STEP); components/resize-handle.tsx | layout/panel-size.test.ts::keyboard… |
| NFR-A11Y-07 | Reduced motion | `prefers-reduced-motion` disables the outline flash | web/src/styles/viewer.css (.outline-flash reduced-motion rule) | UNTESTED |
| NFR-A11Y-08 | Tooltips on keyboard focus | 1000 ms tab-focus window | web/src/components/ui/tooltip.tsx (TAB_FOCUS_MS) | UNTESTED |
| NFR-A11Y-09 | Changed folders have text, not just a dot | sr-only "N changed files" | web/src/components/tree/dir-item.tsx (DirItem) | UNTESTED |
| NFR-A11Y-10 | Virtual tables expose full size | aria-rowcount / aria-rowindex | web/src/components/viewers/table/data-table.tsx (DataTable) | UNTESTED |

## Compatibility and packaging

| ID | Requirement | Value | Defined at | Verified by |
|---|---|---|---|---|
| NFR-COMPAT-01 | Python | ≥3.13 | pyproject.toml ([project] requires-python, classifiers) | CI `uv run pytest` |
| NFR-COMPAT-02 | Operating systems | macOS and Linux (no Windows build; installer refuses Windows) | pyproject.toml ([project] classifiers); .github/workflows/desktop-release.yml (build, matrix); install.sh (detect_platform) | CI matrix |
| NFR-COMPAT-03 | Server dependencies | fastapi ≥0.115, uvicorn ≥0.30, sse-starlette ≥2.1, watchfiles ≥0.24, openpyxl ≥3.1, playwright ≥1.64.0, python-multipart ≥0.0.32, mammoth ≥1.8 | pyproject.toml ([project] dependencies) | CI |
| NFR-COMPAT-04 | Node | ≥23.6 (CI 24) | web/package.json (engines); workflows | CI |
| NFR-COMPAT-05 | Next / React | 16.5.3 / 19.3.0, static export to web/out | web/package.json (dependencies: next, react) | packaging/test_packaging.py::test_ui_bundled_in_package_wins |
| NFR-COMPAT-06 | Electron / electron-builder | ^45.1.0 / ^26.18.0 | desktop/package.json (devDependencies: electron, electron-builder) | CI desktop-release |
| NFR-COMPAT-07 | git | ≥2.32; 2.40 adds GIT_ATTR_SOURCE; 2.45 adds GIT_NO_LAZY_FETCH (older git refuses partial clones) | git/constants.py (GIT_MIN_VERSION, ATTR_SOURCE_VERSION, NO_LAZY_FETCH_VERSION) | git/test_status.py, git/test_detect.py |
| NFR-COMPAT-08 | SQLite | FTS5 required; contentless_delete from 3.43, else tombstone rebuilds | search/constants.py (CONTENTLESS_DELETE) | search/test_index_live.py::test_tombstones_rebuilt_when_too_many; `--self-check` |
| NFR-COMPAT-09 | macOS app | dmg per arch (arm64, x64), min macOS 12, ad-hoc signed, no hardened runtime | desktop/electron-builder.yml (mac, dmg); desktop/scripts/after-pack.js | CI desktop-release + E2E-pkg |
| NFR-COMPAT-10 | Linux app | AppImage + deb built on ubuntu-22.04, fixed deb deps; installer x86_64 only | desktop/electron-builder.yml (linux, deb); install.sh | CI desktop-release + E2E-pkg (xvfb) |
| NFR-COMPAT-11 | Packaging layout | asar; PyInstaller onedir server and web/out in extraResources; npmRebuild off; no auto-update | desktop/electron-builder.yml (appId … artifactName) | CI desktop-release |
| NFR-COMPAT-12 | Data dir location | `.data` in a checkout, per-user when installed; desktop `<userData>/data` | config/locations.py (PKG_DIR … DEFAULT_DATA_DIR); desktop/src/storage/paths.ts dataDir | packaging/test_packaging.py::test_data_dir_in_checkout_is_dot_data, ::test_data_dir_when_installed_is_per_user |
| NFR-COMPAT-13 | Env prefix | `DELTADECK_`, legacy `DOCS_VIEWER_` still read | config/env.py (ENV_PREFIX, LEGACY_ENV_PREFIX, env_var) | api/test_deny.py::test_former_env_prefix_still_read |
| NFR-COMPAT-14 | Legacy desktop profile | `Local Docs Viewer` profile migrated | desktop/src/storage/user-data.ts | desktop/test/storage/user-data.test.js::FR-DESK-LIFE-04 |
| NFR-COMPAT-15 | Version in three places agrees | pyproject.toml, `__init__.py`, desktop/package.json (0.2.9) | see FR-DIST-CI-05 | CI pypi-release tag check |

## Baseline notes

- Cold colour is later than "settled" for code-lines.tsx and README.md
  (NFR-PERF-OPEN-02, -05): "settled" is the first quiet DOM window, so it can
  end before highlighting lands. Compare each column only with itself.
- NFR-PERF-OPEN-08/-09: the one `/api/content` on a cold CSV open is not the
  open-time parallel fetch (FR-UI-30 asks only for the first table page for
  csv/xlsx). It is the change tracker reading the CSV's text once, after
  `/api/file`, for the "changed since viewed" snapshot, banner and **Show
  changes** (FR-CHANGES-11; changes/change-rules.test.ts "tracked kinds: csv by its
  own text, xlsx not at all"). Warm and Back opens reuse the snapshot and make
  no `/api/content`; .xlsx has no tracked text and never makes one. The 5th
  request on orders-25k.csv (4 on small.csv) is the `/api/seen/commit` of the
  file left before it, landing inside the measured window.
- NFR-PERF-IDX-02 and NFR-PERF-API-10 (first call) vary widely between runs;
  their tolerances are wider on purpose.
- The memory script was changed between runs (hiding.py now waits for
  "Per-folder hidden-file", since only on-screen lines render after 8399575),
  so run 1 has no hiding.py or 2-minute numbers. NFR-PERF-API-07 is run 2 only.
- One Next-page click in the table scenario hits a disabled button (the file
  has five pages). Expected.
