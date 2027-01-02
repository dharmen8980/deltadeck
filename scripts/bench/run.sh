#!/bin/bash
# DeltaDeck NFR baseline (docs/requirements/non-functional.md): one command re-runs everything and
# writes <results>/<stamp>/ + summary.md. Needs macOS (footprint), curl, .venv (uv sync), system
# Chrome and playwright-core (desktop devDependency; see docs/development.md "Benchmarks").
#   scripts/bench/run.sh                 build web, run all phases
#   SKIP_BUILD=1 scripts/bench/run.sh    reuse web/out
#   PHASES="start lat bundle open code mem" scripts/bench/run.sh   (subset; default all)
#   BENCH_DIR=<dir>   fixtures + results (default $TMPDIR/deltadeck-bench, outside the repo).
#                     OUT_DIR=<dir> overrides the results folder.
#   REPO=<checkout>   code under test: only its .venv (python -m deltadeck) and web/ (build, web/out)
#                     are used (default: this repo). Harness scripts always come from this repo.
#   BENCH_ROOT_REPO=<dir>  folder served as "repo" (default: fixtures/repo, this repo frozen at 969080b
#                     by fixtures/build.sh), so plan/driver/lat paths stay valid across refactors.
# Compare before/after: REPO=<before-worktree> scripts/bench/run.sh, then REPO=<this repo> scripts/bench/run.sh,
#   then python3 scripts/bench/harness/summarize.py <before results> <after results>
# Ports 8780-8783 (BENCH_PORT_BASE moves them; never 8765/8766). Servers run from source (.venv) with --data-dir under the results folder.
# Compare with the committed baseline: python3 scripts/bench/harness/summarize.py scripts/bench/baseline <results>
#   (TOL=0.15 default; flags REGRESSION?)
set -u
B="$(cd "$(dirname "$0")" && pwd)"
H="$B/harness"
REPO="${REPO:-$(cd "$B/../.." && pwd)}"; REPO="$(cd "$REPO" && pwd)"; export REPO
WORK="${BENCH_DIR:-${TMPDIR:-/tmp}/deltadeck-bench}"
F="$WORK/fixtures"
ROOT_REPO="${BENCH_ROOT_REPO:-$F/repo}"; export BENCH_ROOT_REPO="$ROOT_REPO"
OUT="${OUT_DIR:-$WORK/results/$(date +%Y%m%d-%H%M%S)}"
PHASES="${PHASES:-start lat bundle open code mem}"
mkdir -p "$OUT"; export OUT
has() { [[ " $PHASES " == *" $1 "* ]]; }
log() { echo "[$(date +%H:%M:%S)] $*"; }
PB="${BENCH_PORT_BASE:-8780}"; P_REPO=$PB; P_ROOT2=$((PB + 1)); P_BIG=$((PB + 2)); P_CODE=$((PB + 3))
for p in $P_REPO $P_ROOT2 $P_BIG $P_CODE; do
  if lsof -iTCP:$p -sTCP:LISTEN >/dev/null 2>&1; then echo "port $p busy"; exit 1; fi
done
"$B/fixtures/build.sh" "$F" || { echo "fixtures failed"; exit 1; }   # first run only: root2, coderoot, the 20k folder, repo

git -C "$REPO" rev-parse HEAD > "$OUT/commit"; git -C "$REPO" status --short > "$OUT/git-status"
echo "$ROOT_REPO" > "$OUT/root-repo"
if [ -z "${SKIP_BUILD:-}" ]; then log "building web"; (cd "$REPO/web" && npm run build > "$OUT/build.log" 2>&1) || { echo "build failed"; exit 1; }; fi

stopall() { for n in repo root2 big code; do python3 "$H/srv.py" stop "$OUT" $n 2>/dev/null; done; }
trap stopall EXIT

# --- bundle on disk
S="$REPO/web/out/_next/static"
python3 - "$S" > "$OUT/bundle-disk.json" <<'EOF'
import os, sys, json
root = sys.argv[1]; tot = {"all": 0, "js": 0, "css": 0, "media": 0, "files": 0}
for d, _, fs in os.walk(root):
    for f in fs:
        s = os.path.getsize(os.path.join(d, f)); tot["all"] += s; tot["files"] += 1
        k = "js" if f.endswith(".js") else "css" if f.endswith(".css") else "media"; tot[k] += s
out = os.path.dirname(os.path.dirname(root)); tot["out_dir_total"] = sum(os.path.getsize(os.path.join(d, f)) for d, _, fs in os.walk(out) for f in fs)
print(json.dumps(tot))
EOF

# --- cold start + index build: 3 cold (fresh data dir) and 2 warm (existing index) starts per root
if has start; then
  log "cold start / index timings"
  for n in 1 2 3; do
    python3 "$H/srv.py" start "cs-repo-$n" "$ROOT_REPO" $P_REPO "$OUT" >> "$OUT/start.jsonl"
    python3 "$H/srv.py" stop "$OUT" "cs-repo-$n"
  done
  for n in 1 2; do
    cp -R "$OUT/data-cs-repo-1" "$OUT/data-ws-repo-$n" 2>/dev/null
    KIND=warm python3 "$H/srv.py" start "ws-repo-$n" "$ROOT_REPO" $P_REPO "$OUT" >> "$OUT/start.jsonl"
    python3 "$H/srv.py" stop "$OUT" "ws-repo-$n"
  done
  for n in 1 2; do
    python3 "$H/srv.py" start "cs-big-$n" "$F/big" $P_BIG "$OUT" >> "$OUT/start.jsonl"
    python3 "$H/srv.py" stop "$OUT" "cs-big-$n"
  done
  cp -R "$OUT/data-cs-big-1" "$OUT/data-ws-big-1"
  KIND=warm python3 "$H/srv.py" start "ws-big-1" "$F/big" $P_BIG "$OUT" >> "$OUT/start.jsonl"
  python3 "$H/srv.py" stop "$OUT" "ws-big-1"
  rm -rf "$OUT"/data-cs-* "$OUT"/data-ws-*
  cat "$OUT/start.jsonl"
fi

# --- measurement servers (fresh data dirs)
log "starting measurement servers"
python3 "$H/srv.py" start repo "$ROOT_REPO" $P_REPO "$OUT" > "$OUT/srv-repo.json"
python3 "$H/srv.py" start root2 "$F/root2" $P_ROOT2 "$OUT" > "$OUT/srv-root2.json"
python3 "$H/srv.py" start big "$F/big" $P_BIG "$OUT" > "$OUT/srv-big.json"
python3 "$H/srv.py" start code "$F/coderoot" $P_CODE "$OUT" > "$OUT/srv-code.json"
cat "$OUT"/srv-*.json
PID_REPO=$(cat "$OUT/pid-repo"); PID_BIG=$(cat "$OUT/pid-big"); PID_ROOT2=$(cat "$OUT/pid-root2")
sleep 10
python3 "$H/mem.py" "server-idle:repo" server=$PID_REPO
python3 "$H/mem.py" "server-idle:big" server=$PID_BIG
python3 "$H/mem.py" "server-idle:root2" server=$PID_ROOT2

# --- endpoint latencies
if has lat; then
  log "endpoint latencies"
  L="$OUT/lat.jsonl"; R=http://127.0.0.1:$P_REPO; R2=http://127.0.0.1:$P_ROOT2; BG=http://127.0.0.1:$P_BIG
  python3 "$H/lat.py" "$L" config-repo "$R/api/config"
  python3 "$H/lat.py" "$L" tree-repo "$R/api/tree"
  python3 "$H/lat.py" "$L" tree-big "$BG/api/tree"
  python3 "$H/lat.py" "$L" file-hiding.py "$R/api/file?path=server/deltadeck/hiding.py"
  python3 "$H/lat.py" "$L" content-app-shell.tsx "$R/api/content?path=web/src/components/app-shell.tsx"
  python3 "$H/lat.py" "$L" content-package-lock "$R/api/content?path=web/package-lock.json"
  python3 "$H/lat.py" "$L" content-README.md "$R/api/content?path=README.md"
  python3 "$H/lat.py" "$L" csv-deep-24000-cold "$R2/api/csv?path=orders-25k.csv&offset=24000" 0
  python3 "$H/lat.py" "$L" csv-page1 "$R2/api/csv?path=orders-25k.csv&offset=0"
  python3 "$H/lat.py" "$L" csv-deep-24000 "$R2/api/csv?path=orders-25k.csv&offset=24000"
  python3 "$H/lat.py" "$L" csv-small "$R2/api/csv?path=small.csv&offset=0"
  python3 "$H/lat.py" "$L" xlsx-sheet0 "$R2/api/xlsx?path=sales-3500.xlsx&sheet=0&offset=0"
  python3 "$H/lat.py" "$L" xlsx-deep-3000 "$R2/api/xlsx?path=sales-3500.xlsx&sheet=0&offset=3000"
  python3 "$H/lat.py" "$L" docx-html "$R2/api/docx?path=report.docx"
  python3 "$H/lat.py" "$L" docx-md "$R2/api/docx?path=report.docx&format=markdown"
  python3 "$H/lat.py" "$L" search-repo-render "$R/api/search?q=render&limit=50"
  python3 "$H/lat.py" "$L" search-repo-prefix "$R/api/search?q=hid&limit=50"
  python3 "$H/lat.py" "$L" search-big-memory "$BG/api/search?q=memory&limit=50"
  python3 "$H/lat.py" "$L" git-status-repo "$R/api/git/status"
  python3 "$H/lat.py" "$L" git-status-root2 "$R2/api/git/status"
fi

# --- bundle loaded by the browser
if has bundle; then log "bundle (browser)"; node "$H/bundle.mjs" http://127.0.0.1:$P_REPO "$OUT/bundle-browser.json"; fi

# --- click-to-open timings (real UI)
if has open; then
  log "open timings: repo"; node "$H/open.mjs" http://127.0.0.1:$P_REPO "$H/plan-repo.json" "$OUT/open-repo" --back | tee "$OUT/open-repo.txt"
  log "open timings: root2"; node "$H/open.mjs" http://127.0.0.1:$P_ROOT2 "$H/plan-root2.json" "$OUT/open-root2" --back | tee "$OUT/open-root2.txt"
fi

# --- code view: 5k-line file first paint / highlight + renderer memory
if has code; then log "code view"; node "$H/code.mjs" http://127.0.0.1:$P_CODE base | tee "$OUT/code.txt"; fi

# --- memory: repo scenarios (idle, package-lock, hiding.py, 2-minute navigation) and the 20k folder (tables)
if has mem; then
  log "memory: repo"; node "$H/driver.mjs" web http://127.0.0.1:$P_REPO $PID_REPO repo | tee "$OUT/mem-repo.txt"
  log "memory: big"; node "$H/driver.mjs" web http://127.0.0.1:$P_BIG $PID_BIG big | tee "$OUT/mem-big.txt"
fi

stopall; trap - EXIT
rm -rf "$OUT"/chrome-* "$OUT"/data-*
git -C "$REPO" status --short > "$OUT/git-status-after"
python3 "$H/summarize.py" "$OUT" | tee "$OUT/summary.md"
log "done: $OUT"
