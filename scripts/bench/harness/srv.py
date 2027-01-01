#!/usr/bin/env python3
"""srv.py start <name> <root> <port> <outdir>  -> spawns the server from source, prints JSON:
     {pid, cold_start_ms (spawn -> first /api/config 200), index_ms (spawn -> search.indexing false), indexed_files}
   srv.py stop <outdir> <name>"""
import json, os, signal, subprocess, sys, time, urllib.request

REPO = os.environ.get("REPO") or os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
PY = os.environ.get("BENCH_PYTHON") or f"{REPO}/.venv/bin/python"


def get(url, timeout=2):
    with urllib.request.urlopen(url, timeout=timeout) as r:
        return r.status, r.read()


def start(name, root, port, outdir):
    data = os.path.join(outdir, f"data-{name}")
    log = open(os.path.join(outdir, f"server-{name}.log"), "w")
    t0 = time.perf_counter()
    p = subprocess.Popen([PY, "-m", "deltadeck", "--root", root, "--port", str(port), "--data-dir", data],
                         cwd=REPO, stdout=log, stderr=subprocess.STDOUT, start_new_session=True)
    open(os.path.join(outdir, f"pid-{name}"), "w").write(str(p.pid))
    base = f"http://127.0.0.1:{port}"
    cold = None
    while time.perf_counter() - t0 < 60:
        try:
            st, _ = get(base + "/api/config", 1)
            if st == 200:
                cold = (time.perf_counter() - t0) * 1000
                break
        except Exception:
            pass
        time.sleep(0.01)
    idx = None
    info = {}
    while time.perf_counter() - t0 < 600:
        try:
            _, body = get(base + "/api/search?q=zzqqxx&limit=1", 5)
            info = json.loads(body)
            if info.get("indexing") is False:
                idx = (time.perf_counter() - t0) * 1000
                break
        except Exception:
            pass
        time.sleep(0.05)
    out = {"kind": os.environ.get("KIND", "cold"), "name": name, "pid": p.pid, "port": port, "cold_start_ms": round(cold or -1, 1), "index_ms": round(idx or -1, 1),
           "indexed_files": info.get("indexed_files"), "indexable_files": info.get("indexable_files")}
    print(json.dumps(out))


def stop(outdir, name):
    pf = os.path.join(outdir, f"pid-{name}")
    try:
        pid = int(open(pf).read())
        os.killpg(pid, signal.SIGTERM)
        for _ in range(50):
            try:
                os.kill(pid, 0)
                time.sleep(0.1)
            except OSError:
                break
        else:
            os.killpg(pid, signal.SIGKILL)
    except Exception as e:
        print(f"stop {name}: {e}", file=sys.stderr)


if __name__ == "__main__":
    if sys.argv[1] == "start":
        start(sys.argv[2], sys.argv[3], int(sys.argv[4]), sys.argv[5])
    else:
        stop(sys.argv[2], sys.argv[3])
