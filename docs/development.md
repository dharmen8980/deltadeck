# Development

Running from source, the dev server, and the tests.

## Prerequisites

- [uv](https://docs.astral.sh/uv/). It provides Python 3.13 (sqlite with FTS5).
- Node.js and npm. Built and tested with Node 26 and Next.js 16.5.
- Google Chrome, only for PDF export. The system install is used
  (`/Applications/Google Chrome.app` or `~/Applications/...` on macOS,
  `google-chrome` on Linux, or the `DELTADECK_CHROME` env var pointing at the
  executable). The `playwright` Python package drives it; **never run
  `playwright install`**, no browser is downloaded.

## Install

```sh
git clone https://github.com/dharmen8980/deltadeck.git
cd deltadeck
uv sync                 # Python deps into .venv
cd web && npm ci        # JS deps (all assets are bundled; nothing loads from a CDN)
```

If the default uv cache is not writable, use
`UV_CACHE_DIR=$PWD/.cache/uv uv sync`.

## Build and run

```sh
cd web && npm run build        # writes web/out (static export)
cd .. && uv run deltadeck         # http://127.0.0.1:8765/  (choose a folder in the browser)
uv run deltadeck --root ~/notes   # or start on a given folder
```

If `web/out` is missing, the server still serves `/api/*`. It prints a hint to
run `npm run build`, and `/` returns a 503 JSON message.

## Dev mode (hot reload for the UI)

```sh
uv run deltadeck                  # backend on 127.0.0.1:8765
cd web && npm run dev          # Next dev server on http://127.0.0.1:3000
```

In the development phase, `next.config.ts` proxies `/api/*` to
`http://127.0.0.1:${DELTADECK_PORT:-8765}`. It also turns off gzip so the SSE
stream is not buffered. The production build is a plain `output: 'export'` with
no rewrites. Both npm scripts set `NEXT_TELEMETRY_DISABLED=1`, and the dev
server binds to 127.0.0.1 only.

Dev mode keeps the DNS-rebinding defence: the `/api` rewrite only applies when
the browser's `Host` is `127.0.0.1` or `localhost` (any other Host gets a 404),
and FastAPI also rejects requests whose `X-Forwarded-Host` / `Forwarded: host=`
is not loopback. `next dev` sends the same CSP, `Referrer-Policy` and `nosniff`
headers as production, with `'unsafe-eval'` and a same-host websocket added
because React refresh and HMR need them.

## Idle cost

These numbers come from an Apple Silicon Mac. Idle CPU is the server process's
CPU time over 120 s, with one live-update stream open unless the scenario says
otherwise. The synthetic tree has 50,000 files in 5,611 folders.

| Scenario | Before (rescan every 10 s) | After |
|---|---|---|
| `docs/` (11 files), idle | 0.46 % | 0.29 % |
| `~/Desktop` (64k files, 13.7k folders), idle | 12.3 % | 0.35 % (plus about 0.1 % from the backstop timers on average) |
| Synthetic tree, idle | 8.3 % | 0.33 % |
| Synthetic tree, watcher failing on every start, idle | n/a | 0.43 % |
| Synthetic tree, watcher silently dead, idle | 7.9 % | 1.4 % (directory pass every 20 s, full pass every 60 s) |
| Create / edit / rename / delete | 0.12 / 0.15 / 0.89 / 0.12 s | 0.14 / 0.14 / 0.14 / 0.15 s (the first event after startup takes about 1.7 s) |
| Folder of 20 files moved in / folder renamed | 0.13 / 0.17 s | 0.15 / 0.13 s |
| 5k files created / then edited (burst) | 0.52 / 23.2 s (24.7 s CPU) | 0.52 / 0.60 s (0.63 s CPU, plus the follow-up full pass) |
| Create / edit, watcher failing | n/a | 30 / 120 s (bounds 30 s and 5 min) |
| Create / edit, watcher silently dead | 10.8 / 10.9 s | 6 / 40 s (with 20 s and 60 s timers; the defaults bound them at 5 min and 30 min) |
| Volume holding the root ejected / remounted after an edit made elsewhere (disk image) | not seen / 10 s | 0.6 / 0.7 s |

Most of the remaining floor is not the viewer's: a bare uvicorn server costs
about 0.2 % (its main loop wakes every 0.1 s), and `watchfiles` about 0.05 %
(it checks for events every 100 ms; that step adds up to 0.1 s of latency).

Cost of one backstop pass on `~/Desktop`:

| Pass | CPU time |
|---|---|
| Directory pass | 0.09 to 0.11 s (each changed directory is listed once) |
| Full pass | 1.1 to 1.9 s, spread over about 2.2 s (utility QoS and the pauses keep it near half a core) |
| Startup scan | 3.1 to 3.5 s |

A directory pass over a folder of 20,000 files after one new file costs about
0.07 s (it was 2.4 s when every file was rescanned on its own).

## Tests

Before a refactor, check the [functional](requirements/functional.md) and [non-functional](requirements/non-functional.md) requirements: every behaviour, limit and measured baseline, with the tests that cover it.

```sh
uv run pytest -q
```

The tests use pytest `tmp_path` fixtures only and never touch the real root.
`server/tests/` mirrors the server's features (`api/`, `fs/`, `edit/`, `hiding/`,
`search/`, `tree/`, `watch/`, `git/`, `documents/`, `seen/`, `roots/`,
`desktop/`, `packaging/`). Fixtures live in `conftest.py` files (the top one
holds the ones every test gets); shared helper functions live in the
`helpers/` package and are imported as `helpers.<module>`, never from a
conftest. pytest runs with `--import-mode=importlib` and `server/tests` on its
`pythonpath` (pyproject.toml), so test files in different folders may share a
name.
They cover path safety, the deny list, symlinks, large-file chunking, search,
security headers and live updates (watcher, reconcile, renames, SSE).
`watch/` (`test_watch_loop.py`, `test_intervals_mounts.py`, `test_reconciler.py`) covers change detection without polling:
- updates driven by the watcher alone, with every backstop timer off;
- the watcher restarting after an error or an unexpected end, and asking for a
  full pass each time;
- a large batch asking for a directory pass and then a full one (a possible
  overflow, at most one per minute), a root event asking for a directory pass
  rather than a full one, and an unknown path asking for a full pass;
- small batches not resolving every path;
- the backstop timers, `0` turning them off, and the shorter timers while the
  watcher is down (injected clocks, no sleeps);
- wake and clock jumps (a directory pass on a local volume, a full pass on a
  network one), and the root's volume going away and coming back;
- pausing without clients, resuming on an HTTP request or a live-update
  stream, and `--rescan-when-idle`;
- the directory pass, which catches creates, deletes, renames, mkdir plus move,
  directory moves and removed trees, re-lists only the changed directories,
  always re-lists racy ones but trusts far-future ones, respects deny and
  ignore, misses an in-place edit that the full pass catches, and lists a
  20,000-file directory once (one create in it costs well under 0.5 s);
- case-only renames of a file and a folder leaving no duplicate, whether the
  watcher, a directory pass or a full pass sees them;
- a cancelled pass (shutdown, folder switch) committing nothing;
- the full pass matching a fresh scan;
- the one-regex hidden-name test matching `is_hidden`;
- 5000 file scopes applied in well under 3 s;
- the network-volume defaults, including Linux `fuse.*` mounts;
- the CLI and env options.
`documents/test_pdf.py` checks that `/api/pdf` refuses traversal, denied and
non-markdown paths and cross-site requests, that the request-blocking route
and WebSocket handlers abort external URLs, the idle-close deadline and the
stale-profile sweep, and (only when Chrome and `web/out` exist, otherwise skipped) renders a
real PDF end to end on a free port and checks the temporary profile is removed.
`edit/test_edit_*.py` cover editing: off by default (every endpoint 403, nothing
changes), token/Origin/Sec-Fetch-Site/Host/content-type checks, traversal and
symlink refusals, denied and ignored names, atomic saves and 409 conflicts,
history pruning and restore, trash, uploads, and that the tree, search and SSE
see each change exactly once. `edit/test_env_edit.py` covers saving an existing
`.env` file after reveal (version checks, nested and case-folded names, still
hidden, not searched or served raw, no history and no copy of its text in the
data dir), keys and `--deny` files staying read-only, create / rename / copy /
delete and symlinks refused, and `--no-reveal` and read-only mode blocking it.
`fs/test_paths.py` and the `hiding/` tests also cover dotfiles: the `dot` reason and
its precedence (never, deny, a choice, a pattern and the ignore list win; git
tracking does not lift it), hidden dotfolders never walked, showing one dotfile, the Dotfiles group header,
`hide_dot` saved per folder (on for older files) and off when the data dir
overlaps the folder. `roots/` (`test_switcher.py`, `test_picker.py`, `test_gate.py`) covers folder switching: startup
resolution (CLI > env > `state.json`), the no-folder mode, pick (with a fake
dialog), cancel, switch only to recent folders, forget, the token / Origin /
Sec-Fetch-Site / content-type gate, `--lock-root`, edit mode per folder and
the data-dir overlap opening read-only, the old app's SSE streams and background tasks
ending after a switch, and serialised concurrent switches. No test opens a
real dialog. All of them use `tmp_path` roots and data dirs.
`seen/` (`test_db.py`, `test_routes.py`) covers the changes history (`/api/seen*`): commit / get /
snapshot / mark / rename / clear, commits by SHA-256 (match, file changed
again, missing file, over 2 MB, malformed digest), snapshot and record limits with oldest-first
pruning (and a full disk keeping the record without text), file and folder
renames, namespacing by root and refusal of a stale root after a switch,
`--lock-root` (history writes still allowed while `/api/roots` POSTs get
403) and no-folder mode, the token / Origin / Sec-Fetch-Site / Host /
content-type gate and body limit, path traversal and denied names, the
data-dir overlap and unwritable data dir turning it off, and the `seen` SSE
event. `search/` (`test_index_live.py`, `test_query.py`, `test_selection.py`, `test_storage.py`) covers the on-disk search index: contentless
insert / update / delete / rename (with and without `contentless_delete`, and
the tombstone rebuild), snippets read from disk (diacritics, NFD text, files
changed or deleted since indexing, `.docx` from the cache and its time
budget), persistence and an incremental restart that reads only changed files,
schema / tokenizer / root / mode mismatch and corrupt, foreign, truncated or
symlinked databases being rebuilt, caps with the status in `/api/search` and
the deterministic selection, the CLI / env options, a full disk, the data dir
inside the root (temp file, nothing written in the root) or the temp dir inside
it (memory), two roots sharing a data dir, the same root opened twice (temp
file), `stop()` cleanup, pruning, sweeping abandoned temporary indexes, and denied or symlinked hits giving no
snippet. Also: damaged FTS pages found on restart (quick_check) or by a query
(one reset, then a rebuild), unreadable files and failed `.docx` conversions
taking no cap slot and not being read again until they change (also across a
restart), changes under a cap applied without a full re-plan (and the result
matching `plan_selection`), re-plans running throttled on their own thread,
a failed write retried by a later change, the old-SQLite tombstone rebuild by
dead bytes in the background, a hit whose file changed on disk before the
watcher saw it, and a `.lock` file unlinked between open and flock. `search/test_complete.py` covers completion names: per-language extraction and the per-file cap, the names rows following inserts / updates / renames / deletes (and the tombstone rebuild), an old-schema index being rebuilt (and names cleared on a reset), and `/api/complete` ranking (extensionless files, literal `_` / `%`), the per-query scan cap and validation. `git/` (`test_status.py`, `test_blob_blame.py`, `test_detect.py`; skipped when git is missing) builds real temporary
repositories: status with M/A/D/R/?? and line counts, denied and ignored names
hidden, a root in a subfolder of the repository, the last commit's version
(unchanged, new, deleted, renamed, binary), a denied file in history, a rename
away from a denied name and a symlink to one refused, blame and its size limit, a malicious repository config
(`core.fsmonitor`, `diff.external`, `textconv`, clean/smudge and `process`
filters, hooks, pager) pointing at a script that would create a marker file
and never does, nothing written inside the repository, not a repository and
`--git off` turning git off, a root inside `.git`, cross-site requests and
other methods refused, timeouts killing git, the output cap, finding git and
the setting, and an unborn `HEAD`. `documents/test_docx_*.py` cover `.docx` (documents built by `helpers/docx_build.py`, no
python-docx): headings, lists, tables, links, footnotes and images in both
the HTML and the markdown, markdown escaping, the server sanitizer
(script/style/`on*`/`javascript:`/external images), an embedded style map
being ignored, DOCTYPE/ENTITY refusal (also UTF-16, and in a main part with
a non-`.xml` name), zip bombs, part count, per-part and total XML size
limits, merged-cell (rowspan) column alignment in the markdown, the style map
(Title, Subtitle, Quote, underline) and quiet style notes, bookmark anchors,
the 503 when a conversion is busy, indexing's own lock and cache priority,
the git blob cache, corrupt, non-zip and OLE files, image limits, truncation at
a block, `/api/docx` (formats, 400/403/404/413/422), cache invalidation and
bounds, search indexing and reindexing on change, the seen digest of the
markdown, view-only (415 on save and create), `/api/pdf` accepting `.docx`
and git's last-commit version as markdown, and a markdown and an HTML request
for the same document sharing one conversion.
`documents/test_table_paging.py` covers the CSV / xlsx pages (`/api/csv?offset=`,
`/api/xlsx?sheet=&offset=`): first, middle, last and past-the-end pages,
offsets off a checkpoint, the byte-offset checkpoints being recorded, reused
and reset when the file changes, quoted multi-line fields across pages, invalid
UTF-8 and CR lines, TSV, the estimated total of a huge file and its exact value
once the end is read, the page size of a wide last page, xlsx sheets (names,
row counts, the first row as header, a clamped sheet index, cached counts) and
422 for a bad offset or sheet. `api/test_security_and_api.py` also checks that
`/api/raw` answers 304 to a matching `If-None-Match`.
`desktop/` covers desktop mode against a fake bridge: picker success,
cancel, 409, timeout and token refusal; PDF success, the payload (same-origin
`/print` URL and query, templates, margins, timeouts) and every error-status
mapping; the CLI refusing `--desktop` without the bridge env, printing
`DELTADECK_READY` once it accepts connections, exiting on stdin EOF; and that
playwright is never imported.

Frontend checks: `cd web && npm run lint && npx tsc --noEmit`.

Frontend unit tests: `cd web && npm test`. They use `node --test`, which runs the
TypeScript files in `web/test/` directly (Node 23.6 or newer), and cover the
diff engine and the change summary (`src/lib/diff/`), the change rules (`src/lib/changes/change-rules.ts`),
the What's new list and its lazy summary loader (`src/lib/changes/whats-new.ts`: order,
cache keys, bounded concurrency, LRU, retry after a failure),
the markdown change marks (`src/lib/diff/rehype-change-marks.ts`), the `.docx`
tree and its client-side sanitizing (`src/lib/markdown/docx-hast.ts`, including
bookmark targets) and the
server-backed history client (`src/lib/changes/seen-store.ts`, against a fake
`fetch`: the keepalive cap and the digest fallback, clear, snapshot requests
for one path sharing a fetch) and the git views'
pure parts (`src/lib/git/git.ts`: Uncommitted rows and details, blame grouping
and chunk merging), the search dialog's coverage notice
(`src/lib/find/search-coverage.ts`), and the code outline (`src/lib/outline/`: one test file
per language against realistic samples in `web/test/fixtures/outline/`,
asserting exact names, kinds, lines and nesting; plus the loader, the size
cap, the time budget, abort, the cache, the active-symbol search, the worker's
one-budget run (`run.ts`) and the SCSS / LESS preprocessing staying linear).
The code and text change marks (`src/lib/diff/line-marks.ts`) are covered too:
added, modified and removed lines at the start, middle and end, CRLF and the
final newline, whitespace-only edits, the word-highlight caps and time budget,
the cap on removed lines kept inline, which outline symbols hold a change
(including a Python body's last line removed and the last function of a file
removed), the changes in an unloaded part of a large file, and the
whitespace-only summary with its line counts.
The panel sizes (`src/lib/layout/panel-size.ts`, `test/layout/panel-size.test.ts`): clamping
to the limits and to a share of the window, drag direction per edge, the
keyboard steps, Home / End / Enter, and parsing saved widths and the reading width.
The tables (`test/layout/table-pager.test.ts`, `layout/virtual-rows.test.ts`,
`util/tsv.test.ts`): the pager's first, middle, last and estimated pages, Go to row
and a file that shrank; the rows in view plus overscan, scrolling a row to the
middle, the spacers and the column-width sample; TSV quoting and padding.
The code view (`highlight/code-window.test.ts`, `highlight/highlight-plan.test.ts`,
`files/cache/lru-cache.test.ts`): which lines reach the viewport (also of different
heights), filling and emptying lines as they come into and leave view (pinned
lines kept), tab columns, a selection's text taken from the source; the first
highlighted chunk and the later ones scaled to the time budget; the LRU of
highlighted lines and mermaid diagrams. The open-file cache (`test/files/cache/`):
values used only for the exact version read, the path and byte limits,
forgetting a path or a folder, shared requests (aborted only when every
caller gave up, errors passed to all, detached ones) and the prefetch queue.
Shortcuts and history (`keys/app-keys.test.ts`, `history-index.test.ts`):
Cmd/Ctrl+I and Cmd/Ctrl+[ / ] per platform and on other keyboard layouts,
Shift / Alt never counting, the desktop menu's commands and their echo filter,
the labels; back / forward positions from the history state or the Navigation
API. Code themes (`highlight/code-theme.test.ts`, `highlight/semantic-tokens.test.ts`): each
option's light and dark shiki themes, the saved value, the colour replacements;
Dark+'s semantic colours (identifier classes, context across tokens, only
default-foreground text recoloured, code grammars only).
Find in the file (`src/lib/find/`, `test/find/`) is covered too: query
compiling (match case, whole word, regex and its errors), the match cap and
time budget, the worker's hard timeout, offsets to lines and to table cells,
next / previous with wrap-around, the counter, the shortcuts, the selection and
search-term seeds, the desktop menu's echo filter and the viewer registry.
The worker itself (`worker.ts`) only runs in a browser; the tests use the
main-thread fallback. CI runs them
in `ci.yml` and the desktop-release workflow (`package.json` declares `engines.node >=23.6`).

## Checks and CI

`.github/workflows/ci.yml` runs on every push and pull request (Ubuntu, jobs in
parallel): `uv sync --locked`, the ruff ratchet and `pytest`; web `npm ci`,
`npm test`, `npm run lint`, `tsc --noEmit` and `npm run build`; desktop
`npm ci`, `npm test` and `npm run typecheck`; site `npm run lint`; and the three
guards below. These need only Node (no `npm ci`, no uv):

```sh
node scripts/check-sizes.mjs            # code lines per file; --verbose lists warnings
node scripts/check-sizes.mjs --update   # shrink scripts/size-baseline.json after splitting a file
node scripts/check-test-imports.mjs     # modules reached from web/test import relatively, never "@/"
node scripts/check-requirements.mjs     # code and test references in docs/requirements still resolve
```

- **Sizes:** code lines (not blank, not comment-only) in `server/deltadeck`,
  `web/src`, `desktop/src` and `site/src` warn over 250 and fail over 300; tests
  (`server/tests`, `web/test`, `desktop/test`) warn over 300 and fail over 400.
  Exempt: `web/src/components/ui/` and files with `size-exempt: <reason>` in
  their first 3 lines. A file listed in `scripts/size-baseline.json` fails only
  if it grows. The baseline only shrinks: a smaller or fixed entry fails as
  "stale" until `--update` rewrites it (it never adds entries).
- **Requirements:** every Code / Defined-at reference in
  `docs/requirements/functional.md` and `non-functional.md` must name an
  existing file, and each symbol in it must appear in that file (identifiers,
  `Class.method` parts, route paths such as `GET /api/csv` including ones built
  from constants, `[toml]` sections, `@media` text); every `file::test name`
  must name a test that exists. A rename or move that breaks one fails until the
  row is updated. `--verbose` lists the free-text notes it skips.
- **Ruff:** `uv run python scripts/check-ruff.py` runs ruff (pinned in the dev
  group; default rules plus PLR2004 magic values outside tests) and compares
  counts per file and rule with `scripts/ruff-baseline.json`, the same way:
  new or grown findings fail, smaller counts need `--update`. `uv run ruff check
  <file>` shows the findings.
- **ESLint (web):** `max-lines` (250, tests 400) is a warning.
  `@typescript-eslint/no-magic-numbers` is an error in `web/src` (allows -1, 0,
  1, 2, array indexes, default values, enums and named constants; off in
  `constants.ts` and `constants/` modules, where numbers get their names).
  `components/app-shell.tsx` keeps it a warning until the shell split. The rules web and
  site share (the `no-unused-vars` `_` override and the Next.js ignores) live
  in the root `eslint.base.mjs`, which both `eslint.config.mjs` files spread.
- **Timing-sensitive tests** can fail on a loaded machine and pass on a re-run:
  `git/test_status.py::test_status_timeout_is_an_error_not_a_crash`,
  `git/test_detect.py::test_detection_keeps_retrying_while_git_times_out`,
  `hiding/test_hidden_gitignored.py::test_watch_follows_gitignore`, and the web `diff/line-marks`
  "huge diffs" and `outline/css` "preprocess is linear" tests. CI does not skip
  or retry them; re-run the failed job.

## Benchmarks

`scripts/bench/run.sh` re-runs the measured rows of the
[non-functional requirements](requirements/non-functional.md) (startup, index,
API latency, bundle, open timings, code view, memory) and writes a summary.
macOS only (`footprint`); needs `uv sync`, curl, system Chrome and
`playwright-core`, resolved from `desktop/node_modules` (a desktop
devDependency, so `cd desktop && npm ci` is enough; otherwise
`npm i --no-save playwright-core` in a folder and point `PLAYWRIGHT_FROM` at
its `package.json`).

```sh
SKIP_BUILD=1 scripts/bench/run.sh      # drop SKIP_BUILD to rebuild web/out first; about 5 min
PHASES="lat bundle" scripts/bench/run.sh   # any of: start lat bundle open code mem
python3 scripts/bench/harness/summarize.py scripts/bench/baseline <results dir>   # REGRESSION? over TOL=0.15
```

Fixtures and results go to `BENCH_DIR` (default `$TMPDIR/deltadeck-bench`,
outside the repo). The first run builds the fixtures from
`scripts/bench/fixtures/` (`build.sh`: root2 with its git history from
`root2.bundle`, coderoot, the 20,000-file folder from a fixed seed, and
`repo`). Servers run from source on ports 8780-8783 (`BENCH_PORT_BASE` moves
them) and are stopped at the end. `scripts/bench/baseline/` holds the raw
results of the recorded baseline.

The "repo" folder is not this checkout but a frozen copy of it at commit
969080b (`build.sh` (REPO_FIXTURE_COMMIT): `git archive` without
`node_modules`, `.venv` or `out`, committed once with fixed dates), so plan,
driver and latency paths such as `web/src/components/app-shell.tsx` or
`server/deltadeck/paths.py` stay valid and before/after runs open the same
files. `BENCH_ROOT_REPO=<dir>` serves another folder instead. `REPO=<checkout>`
picks the code under test: only its `.venv` (`python -m deltadeck`) and `web/`
(build, `web/out`) are used; `run.sh`, the harness scripts, plans, fixtures and
`playwright-core` always come from this checkout. To compare before/after:

```sh
git worktree add ../deltadeck-before <before commit>   # uv sync; cd web && npm ci
REPO=../deltadeck-before OUT_DIR=$TMPDIR/bench-before scripts/bench/run.sh
OUT_DIR=$TMPDIR/bench-after scripts/bench/run.sh        # REPO defaults to this checkout
python3 scripts/bench/harness/summarize.py $TMPDIR/bench-before $TMPDIR/bench-after
```

## Viewer memory and open time

Measured in a Chrome tab (its memory with the file open), before and after
rendering only the rows and lines near the screen:

| File | Before | After |
|---|---|---|
| CSV page of 25,000 rows | 434-941 MB | 128-172 MB |
| Code file of 5,000 lines | 256 MB | 156 MB |

First open of a 993-line TSX file, until its text shows: 358 ms before, 63 ms
after (plain text first, highlighting after). Reopening it, or going Back to
it, renders from the in-memory cache.

## Search index memory

Measured on macOS (Apple silicon, SQLite 3.53) with `/usr/bin/time -l`, before
(in-memory FTS5 with the text stored) and after (on-disk contentless index,
default caps). Footprint is the steady-state process footprint after indexing.

| Folder | Version | Index build | Restart | Peak footprint | Steady footprint | Index on disk |
|---|---|---|---|---|---|---|
| `docs/` (small) | before | 0.3 s | 0.3 s | 42 MB | 42 MB | none |
| `docs/` (small) | after | 0.5 s | incremental | 41 MB | 42 MB | 0.1 MB |
| ~/Desktop, 64k files (55k indexable, 1.3 GB) | before | 28 s | 25 s (full) | 2415 MB | 2409 MB | none |
| same | after (50 000 files indexed) | 32 s | 3.7 s | 284 MB | 283 MB cold, 111 MB after restart | 291 MB |
| same | after review fixes (all 55 218 indexed, 100k cap) | 34 s | 0.5 s after the tree scan | 239 MB RSS | 158 MB cold, 107-123 MB after restart | 313 MB |
| synthetic, 60k files, 2.8 GB | before | 125 s | 125 s (full) | 6078 MB | 6076 MB | none |
| same | after (47 798 files, 2 GB cap) | 113 s | 2.1 s | 130 MB | 116 MB cold, 95 MB after restart | 982 MB |
| synthetic, 45k files, 3.1 GB | after review fixes (33 780 files, 2 GB cap) | 63 s | 0.1 s after the tree scan | 134 MB RSS | 103 MB cold, 83 MB after restart | 695 MB |

The cold-build footprint above a restart's is allocator retention (freed
memory macOS keeps), not index data. Query latency stayed in the same range
(tens of ms; up to about 200 ms for very common words, which read 50 hit files
for snippets). With a cap in force a file change costs about 15 ms of CPU
(the full re-plan, about 70-100 ms, runs in the background at most every
5 s); the write-ahead log peaked at 19 MB during the synthetic build.

## Releasing

One tag releases both the desktop app and the Python package.

1. Bump the version in `pyproject.toml`, `server/deltadeck/__init__.py`,
   `desktop/package.json` and `web/package.json` (and the top of their
   `package-lock.json` files). Run `uv lock`.
2. Commit, then tag and push: `git tag v0.2.0 && git push origin v0.2.0`.
3. The desktop-release workflow builds the DMGs, the AppImage and the deb into
   a draft GitHub release. Check it and publish it. The install script only
   sees published releases.
4. The pypi-release workflow builds the web UI, the wheel and the sdist,
   smoke-tests the wheel and publishes to PyPI with trusted publishing (no
   token). It fails if the tag does not match the `pyproject.toml` version.

Run either workflow by hand (workflow_dispatch) to build without releasing.

### The Python package

The wheel carries the built UI as `deltadeck/ui` (`hatch_build.py`). Build
the UI first; without `web/out` the wheel build stops with an error.

```sh
cd web && npm run build && cd ..
uv build --out-dir /tmp/dd-dist
uvx --from /tmp/dd-dist/deltadeck-0.2.0-py3-none-any.whl deltadeck --root ~/notes
```

The server looks for the UI in the installed package first, then in the
checkout's `web/out`. Installed from a wheel, the default data dir is
`~/.local/share/deltadeck` (or `$XDG_DATA_HOME/deltadeck`); from a checkout it
stays `.data`. `uv sync` installs the checkout in editable mode and skips the
UI copy.

### One-time PyPI setup

1. Create an account on [pypi.org](https://pypi.org) and turn on 2FA.
2. Under Account settings, Publishing, add a pending trusted publisher:
   PyPI project name `deltadeck`, owner `dharmen8980`, repository `deltadeck`,
   workflow `pypi-release.yml`, environment `pypi`.
3. In the GitHub repository, Settings, Environments, create an environment
   named `pypi`. Optionally add yourself as a required reviewer, so each
   publish waits for approval.

The first tagged run creates the project on PyPI.
