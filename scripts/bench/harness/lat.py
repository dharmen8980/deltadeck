#!/usr/bin/env python3
"""lat.py <outjsonl> <label> <url> [n=10]  -> curl -w timing: first (cold) call, then n warm calls; median/p90/min + bytes."""
import json, statistics, subprocess, sys

out, label, url = sys.argv[1:4]
n = int(sys.argv[4]) if len(sys.argv) > 4 else 10
FMT = "%{http_code} %{time_starttransfer} %{time_total} %{size_download}"


def one():
    r = subprocess.run(["curl", "-s", "-o", "/dev/null", "-w", FMT, url], capture_output=True, text=True).stdout.split()
    return int(r[0]), float(r[1]) * 1000, float(r[2]) * 1000, int(r[3])


code, _, first, size = one()
ts = [one()[2] for _ in range(n)]
ts.sort()
ts = ts or [first]
rec = {"label": label, "url": url, "status": code, "bytes": size, "first_ms": round(first, 1),
       "median_ms": round(statistics.median(ts), 1), "p90_ms": round(ts[int(0.9 * (len(ts) - 1))], 1), "min_ms": round(ts[0], 1), "n": n}
print(f"{label:28s} {code} first={rec['first_ms']:8.1f} med={rec['median_ms']:8.1f} p90={rec['p90_ms']:8.1f} bytes={size}")
open(out, "a").write(json.dumps(rec) + "\n")
