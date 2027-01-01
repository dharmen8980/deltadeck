#!/usr/bin/env python3
"""summarize.py <resultsDir>              -> markdown table of every metric (also writes metrics.json)
   summarize.py <baselineDir> <newDir>    -> side-by-side with delta % (flag > tolerance)"""
import json, os, statistics, sys


def jl(p):
    return [json.loads(l) for l in open(p)] if os.path.exists(p) else []


def jf(p):
    return json.load(open(p)) if os.path.exists(p) else None


def metrics(d):
    m = {}  # key -> (value, unit)
    st = jl(f"{d}/start.jsonl")
    for kind in ("cold", "warm"):
        for root in ("repo", "big"):
            rs = [r for r in st if ("warm" if r["name"].startswith("ws-") else "cold") == kind and r["name"].split("-")[1] == root]
            if rs:
                m[f"start.{kind}.{root}.config_ms(median)"] = (statistics.median(r["cold_start_ms"] for r in rs), "ms")
                m[f"start.{kind}.{root}.index_ms(median)"] = (statistics.median(r["index_ms"] for r in rs), "ms")
                m[f"start.{root}.indexed_files"] = (rs[0]["indexed_files"], "files")
    for r in jl(f"{d}/mem-results.jsonl"):
        lab = r["label"]
        for g, v in r["groups"].items():
            if g in ("server", "tab_renderer"):
                m[f"mem.{lab}.{g}.fp"] = (v["fp"], "MB")
    for r in jl(f"{d}/heap.jsonl"):
        m[f"mem.{r['label']}.js_heap_used"] = (r["heap"]["used"], "MB")
        m[f"mem.{r['label']}.dom_nodes"] = (r["heap"]["nodes"], "nodes")
    for r in jl(f"{d}/code-results.jsonl"):
        if "ttfp" in r:
            for k, v in r["ttfp"].items():
                m[f"code.big5000.{k}"] = (v, "ms")
        else:
            lab = r["label"]
            m[f"code.{lab}.renderer_fp"] = (r["renderer_fp_mb"], "MB")
            m[f"code.{lab}.js_heap"] = (r["js_heap_mb"], "MB")
            m[f"code.{lab}.dom_nodes"] = (r["dom_nodes"], "nodes")
    for r in jl(f"{d}/lat.jsonl"):
        if r["n"]:
            m[f"lat.{r['label']}.median"] = (r["median_ms"], "ms")
            m[f"lat.{r['label']}.p90"] = (r["p90_ms"], "ms")
        m[f"lat.{r['label']}.first"] = (r["first_ms"], "ms")
        m[f"lat.{r['label']}.bytes"] = (r["bytes"], "B")
    bd = jf(f"{d}/bundle-disk.json")
    if bd:
        for k in ("all", "js", "css", "files", "out_dir_total"):
            m[f"size.static.{k}"] = (bd[k], "files" if k == "files" else "B")
    bb = jf(f"{d}/bundle-browser.json")
    if bb:
        for ph in ("firstLoad", "firstCodeOpen"):
            for t in ("js", "css"):
                m[f"size.{ph}.{t}.decoded"] = (bb[ph][t]["decoded"], "B")
                m[f"size.{ph}.{t}.count"] = (bb[ph][t]["count"], "files")
    for root in ("repo", "root2"):
        o = jf(f"{d}/open-{root}.json") or []
        for r in o:
            if r["label"] == "rapid":
                m[f"open.{root}.rapid10.last_first_content"] = (r["lastFirstContent"], "ms")
                m[f"open.{root}.rapid10.total_to_quiet"] = (r["sinceFirstClickToLastQuiet"], "ms")
                m[f"open.{root}.rapid10.api_requests"] = (len(r["api"]), "req")
                continue
            base = f"open.{root}.{r['label']}.{os.path.basename(r['path'])}"
            m[f"{base}.text"] = (r["firstContent"], "ms")
            if r["firstColor"] is not None:
                m[f"{base}.colour"] = (r["firstColor"], "ms")
            m[f"{base}.settled"] = (r["lastMut"], "ms")
            m[f"{base}.api"] = (len(r["api"]), "req")
    return m


def fmt(v):
    if v is None:
        return "-"
    if isinstance(v, float):
        return f"{v:.1f}"
    return str(v)


def main():
    a = sys.argv[1]
    ma = metrics(a)
    if len(sys.argv) == 2:
        json.dump({k: v[0] for k, v in ma.items()}, open(f"{a}/metrics.json", "w"), indent=1)
        print(f"# Baseline {os.path.basename(a)}  commit {open(a + '/commit').read().strip()[:7] if os.path.exists(a + '/commit') else '?'}\n")
        print("| metric | value | unit |\n|---|---:|---|")
        for k, (v, u) in ma.items():
            print(f"| {k} | {fmt(v)} | {u} |")
        return
    b = sys.argv[2]
    mb = metrics(b)
    tol = float(os.environ.get("TOL", "0.15"))
    print(f"| metric | {os.path.basename(a)} | {os.path.basename(b)} | delta | flag |\n|---|---:|---:|---:|---|")
    for k in list(ma) + [k for k in mb if k not in ma]:
        va, vb = ma.get(k, (None,))[0], mb.get(k, (None,))[0]
        d, flag = "", ""
        if isinstance(va, (int, float)) and isinstance(vb, (int, float)) and va:
            pct = (vb - va) / va
            d = f"{pct * 100:+.0f}%"
            # small absolute values (timings < 30 ms, counts < 3) are noise-dominated
            if pct > tol and abs(vb - va) > (30 if "ms" in ma[k][1] else 0):
                flag = "REGRESSION?"
        elif (va is None) != (vb is None):
            flag = "MISSING"
        print(f"| {k} | {fmt(va)} | {fmt(vb)} | {d} | {flag} |")


main()
