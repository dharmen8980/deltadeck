#!/bin/bash
# build.sh <dest>: builds the benchmark folders under <dest> (skips any that exist).
#   root2/     tables, docx, diagram, png; git history from root2.bundle + one uncommitted edit
#   coderoot/  5k-line big5000.py, a frozen hiding.py and package-lock.json
#   big/       20,000 generated files (gen-big.py, fixed seed) + root2's csv/xlsx under data/
#   repo/      this repo frozen at REPO_FIXTURE_COMMIT (git archive, no node_modules/.venv/out), one
#              local commit with fixed dates, so the "repo" folder is the same before and after refactors
# Keep <dest> outside the repo.
set -eu
F="$(cd "$(dirname "$0")" && pwd)"
D="$1"
REPO_FIXTURE_COMMIT=969080b   # P0: the commit that added this harness
mkdir -p "$D"
if [ ! -d "$D/repo/.git" ]; then
  rm -rf "$D/repo" "$D/repo.tmp"
  mkdir -p "$D/repo.tmp"
  TOP="$(git -C "$F" rev-parse --show-toplevel)"
  git -C "$TOP" archive --format=tar "$REPO_FIXTURE_COMMIT" -- . \
    ':(exclude,glob)**/node_modules/**' ':(exclude,glob)**/.venv/**' ':(exclude,glob)**/out/**' \
    | tar -x -C "$D/repo.tmp"
  G=(git -C "$D/repo.tmp" -c user.name=bench -c user.email=bench@localhost -c commit.gpgsign=false -c core.hooksPath=/dev/null)
  "${G[@]}" init -q -b main
  "${G[@]}" add -A -f .
  GIT_AUTHOR_DATE="2027-01-01T00:00:00Z" GIT_COMMITTER_DATE="2027-01-01T00:00:00Z" \
    "${G[@]}" commit -q --no-verify -m "deltadeck at $REPO_FIXTURE_COMMIT (benchmark fixture)"
  mv "$D/repo.tmp" "$D/repo"
fi
if [ ! -d "$D/root2/.git" ]; then
  rm -rf "$D/root2"
  git init -q -b main "$D/root2"
  git -C "$D/root2" pull -q "$F/root2.bundle" main
  cp "$F/root2-big.py.worktree" "$D/root2/big.py"
fi
if [ ! -d "$D/coderoot" ]; then
  mkdir -p "$D/coderoot"
  cp -R "$F/coderoot/." "$D/coderoot/"
  mv "$D/coderoot/web/package-lock.json.txt" "$D/coderoot/web/package-lock.json"
fi
if [ ! -d "$D/big/pkg00" ]; then
  python3 "$F/gen-big.py" "$D/big" > /dev/null
  mkdir -p "$D/big/data"
  cp "$D/root2/orders-25k.csv" "$D/root2/sales-3500.xlsx" "$D/big/data/"
fi
