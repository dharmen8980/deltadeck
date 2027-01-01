#!/bin/bash
# build.sh <dest>: builds the benchmark folders under <dest> (skips any that exist).
#   root2/     tables, docx, diagram, png; git history from root2.bundle + one uncommitted edit
#   coderoot/  5k-line big5000.py, a frozen hiding.py and package-lock.json
#   big/       20,000 generated files (gen-big.py, fixed seed) + root2's csv/xlsx under data/
# Keep <dest> outside the repo: the repo itself is a benchmark folder and indexes gitignored files.
set -eu
F="$(cd "$(dirname "$0")" && pwd)"
D="$1"
mkdir -p "$D"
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
