#!/usr/bin/env python3
"""mem.py label name=pid[,pid...] ...  -> prints footprint/RSS per group (MB) and appends JSON line to results.jsonl"""
import sys, subprocess, re, json, time, os
UNIT = {"B": 1/2**20, "KB": 1/1024, "MB": 1, "GB": 1024}
def fp(pid):
    try:
        out = subprocess.run(["footprint", str(pid)], capture_output=True, text=True, timeout=60).stdout
    except Exception:
        return None
    m = re.search(r"Footprint:\s*([\d.]+)\s*(B|KB|MB|GB)", out)
    return float(m.group(1)) * UNIT[m.group(2)] if m else None
def rss(pid):
    try:
        return int(subprocess.run(["ps", "-o", "rss=", "-p", str(pid)], capture_output=True, text=True).stdout.strip()) / 1024
    except Exception:
        return None
label = sys.argv[1]
rec = {"label": label, "t": time.time(), "groups": {}}
tf = tr = 0
for g in sys.argv[2:]:
    name, pids = g.split("=", 1)
    f = r = 0
    for p in filter(None, pids.split(",")):
        a, b = fp(p), rss(p)
        f += a or 0; r += b or 0
    rec["groups"][name] = {"fp": round(f, 1), "rss": round(r, 1)}
    tf += f; tr += r
rec["total"] = {"fp": round(tf, 1), "rss": round(tr, 1)}
print(f"[{label}] " + "  ".join(f"{k}: fp {v['fp']:.0f} / rss {v['rss']:.0f}" for k, v in rec["groups"].items()) + f"  | TOTAL fp {tf:.0f} / rss {tr:.0f} MB")
with open(os.path.join(os.environ.get("OUT") or os.path.dirname(os.path.abspath(__file__)), "mem-results.jsonl"), "a") as fh:
    fh.write(json.dumps(rec) + "\n")
