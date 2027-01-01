"""Ruff ratchet: `ruff check` (the pinned version's default rules) plus PLR2004 (magic values, source
only), compared per file and rule with scripts/ruff-baseline.json, today's findings.

A (file, rule) pair fails when its count grows or it is new. The baseline may only shrink: a count
that drops is "stale" and fails until `--update` rewrites the file (which never adds pairs or raises
counts; with no baseline file it seeds one from today's findings).

Usage: uv run python scripts/check-ruff.py [--update] [--verbose]
"""

import json
import subprocess
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BASELINE = ROOT / "scripts" / "ruff-baseline.json"
TARGETS = ["server", "hatch_build.py", "scripts"]
EXCLUDE = "scripts/bench"  # local benchmark harness (throwaway style, not shipped)
EXTRA_RULES = ["PLR2004"]
# Tests compare against literal expected values; magic-value findings there are noise.
PER_FILE_IGNORES = 'lint.per-file-ignores = {"server/tests/**" = ["PLR2004"]}'


def findings() -> dict[str, Counter]:
    cmd = [
        sys.executable, "-m", "ruff", "check", "--output-format", "json", "--no-cache",
        "--extend-select", ",".join(EXTRA_RULES), "--extend-exclude", EXCLUDE,
        "--config", PER_FILE_IGNORES, *TARGETS,
    ]
    out = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, check=False)
    if out.returncode not in (0, 1):
        sys.exit(f"check-ruff: ruff failed\n{out.stderr}")
    result: dict[str, Counter] = {}
    for item in json.loads(out.stdout or "[]"):
        rel = Path(item["filename"]).resolve().relative_to(ROOT).as_posix()
        result.setdefault(rel, Counter())[item["code"] or "syntax"] += 1
    return result


def main(args: list[str]) -> int:
    current = findings()
    seeding = "--update" in args and not BASELINE.exists()
    baseline = {} if not BASELINE.exists() else json.loads(BASELINE.read_text())
    failures, stale = [], []
    nxt: dict[str, dict[str, int]] = {}

    for rel in sorted(current):
        for code, n in sorted(current[rel].items()):
            allowed = baseline.get(rel, {}).get(code)
            if seeding:
                keep = n
            elif allowed is None:
                failures.append(f"{rel}: {n} new {code}")
                continue
            elif n > allowed:
                failures.append(f"{rel}: {code} {n} > baseline {allowed}")
                keep = allowed
            else:
                if n < allowed:
                    stale.append(f"{rel}: {code} baseline {allowed}, now {n}")
                keep = n
            nxt.setdefault(rel, {})[code] = keep
    for rel, codes in baseline.items():
        for code, allowed in codes.items():
            if code not in current.get(rel, {}):
                stale.append(f"{rel}: {code} baseline {allowed}, now 0")

    if "--update" in args:
        BASELINE.write_text(json.dumps(nxt, indent=2, sort_keys=True) + "\n")
        print(f"check-ruff: wrote {BASELINE.relative_to(ROOT)}")
        stale = []

    totals = Counter()
    for codes in current.values():
        totals.update(codes)
    print(f"check-ruff: {sum(totals.values())} findings in {len(current)} files, all within the baseline"
          if not failures else f"check-ruff: {len(failures)} finding group(s) over the baseline")
    if "--verbose" in args:
        for code, n in totals.most_common():
            print(f"  {n:4d}  {code}")
    for s in stale:
        print(f"  stale {s}", file=sys.stderr)
    for f in failures:
        print(f"  FAIL  {f}", file=sys.stderr)
    if failures:
        print("check-ruff: fix them (see `uv run ruff check <file>`) or use a named constant.", file=sys.stderr)
    if stale:
        print("check-ruff: the baseline can shrink; run `uv run python scripts/check-ruff.py --update`.",
              file=sys.stderr)
    return 1 if failures or stale else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
