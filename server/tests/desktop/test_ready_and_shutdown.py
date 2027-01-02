"""The desktop process: no bridge env exits, the ready line and pick, exit on stdin EOF, and
playwright never imported."""

import json
import os
import subprocess
import sys
import textwrap
import threading
import time

import httpx
from deltadeck.desktop import ready_line, start_stdin_watchdog
from helpers.bridge import TOKEN, FakeBridge, ok_pdf
from helpers.fs import write
from helpers.server import free_port


def _env(**extra):
    env = {k: v for k, v in os.environ.items() if not k.startswith(("DELTADECK_", "DOCS_VIEWER_"))}
    env.update(extra)
    return env


def test_desktop_without_bridge_env_exits(tmp_path):
    r = subprocess.run([sys.executable, "-m", "deltadeck", "--desktop", "--port", str(free_port()),
                        "--data-dir", str(tmp_path / "data")], env=_env(), capture_output=True, text=True,
                       timeout=30, stdin=subprocess.DEVNULL, check=False)
    assert r.returncode != 0 and "DELTADECK_BRIDGE_URL" in r.stderr and "DELTADECK_READY" not in r.stdout
    r = subprocess.run([sys.executable, "-m", "deltadeck", "--port", str(free_port()), "--data-dir", str(tmp_path)],
                       env=_env(DELTADECK_DESKTOP="1", DELTADECK_BRIDGE_URL="http://evil.example:1",
                                DELTADECK_BRIDGE_TOKEN=TOKEN),
                       capture_output=True, text=True, timeout=30, stdin=subprocess.DEVNULL, check=False)
    assert r.returncode != 0 and "127.0.0.1" in r.stderr


def _read_line(stream, timeout):
    out: list = []
    t = threading.Thread(target=lambda: out.append(stream.readline()), daemon=True)
    t.start()
    t.join(timeout)
    return out[0] if out else None


def test_ready_line_pick_and_stdin_eof(tmp_path):
    folder = tmp_path / "docs"
    write(folder / "a.md", "# A\n")
    port = free_port()
    with FakeBridge(lambda p, b: (200, {"path": str(folder)})) as br:
        proc = subprocess.Popen(
            [sys.executable, "-m", "deltadeck", "--desktop", "--port", str(port), "--data-dir", str(tmp_path / "data"),
             "--ui-dir", str(tmp_path / "no-ui")],
            env=_env(DELTADECK_BRIDGE_URL=br.url, DELTADECK_BRIDGE_TOKEN=TOKEN),
            stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True)
        try:
            line = _read_line(proc.stdout, 30)
            assert line == ready_line(port) + "\n" == f"DELTADECK_READY http://127.0.0.1:{port}/\n"
            base = f"http://127.0.0.1:{port}"
            cfg = httpx.get(f"{base}/api/config", timeout=5).json()  # accepting connections already
            assert cfg["no_root"] is True
            r = httpx.post(f"{base}/api/roots/pick", json={}, headers={"X-Root-Token": cfg["root_token"]}, timeout=10)
            assert r.status_code == 200 and not r.json()["cancelled"], r.text
            assert br.requests[-1]["path"] == "/pick"
            t0 = time.monotonic()
            proc.stdin.close()  # parent gone
            proc.wait(timeout=6)
            assert time.monotonic() - t0 < 5
        finally:
            if proc.poll() is None:
                proc.kill()
                proc.wait()
    # the folder was remembered in the desktop data dir: the next launch reopens it
    st = json.loads((tmp_path / "data" / "state.json").read_text())
    assert os.path.samefile(st["last_root"], folder)


def test_stdin_watchdog_sets_should_exit():
    r, w = os.pipe()

    class S:
        should_exit = False

    s = S()
    with open(r, "rb") as rf:
        th = start_stdin_watchdog(s, stream=rf, hard_exit_s=3600)
        assert not s.should_exit
        os.close(w)
        th.join(5)
    assert s.should_exit


def test_desktop_never_imports_playwright(tmp_path, root):
    write(root / "doc.md", "# T\n")
    ui = tmp_path / "ui"
    write(ui / "print.html", "<html></html>")
    with FakeBridge(ok_pdf) as br:
        code = textwrap.dedent(f"""
            import sys
            import deltadeck.desktop, deltadeck.api.app, deltadeck.cli, deltadeck.roots, deltadeck.__main__
            from fastapi.testclient import TestClient
            from deltadeck.api.app import create_app
            from deltadeck.config import settings_from_args
            s = settings_from_args(["--desktop", "--root", {str(root)!r}, "--ui-dir", {str(ui)!r},
                                    "--data-dir", {str(tmp_path / "data")!r}])
            with TestClient(create_app(s), base_url="http://127.0.0.1") as c:
                r = c.get("/api/pdf", params={{"path": "doc.md"}})
                assert r.status_code == 200, r.text
            assert "playwright" not in sys.modules, [m for m in sys.modules if "playwright" in m]
            print("ok")
        """)
        r = subprocess.run([sys.executable, "-c", code], capture_output=True, text=True, timeout=60, check=False,
                           env=_env(DELTADECK_BRIDGE_URL=br.url, DELTADECK_BRIDGE_TOKEN=TOKEN))
    assert r.returncode == 0 and r.stdout.strip() == "ok", r.stderr[-2000:]
