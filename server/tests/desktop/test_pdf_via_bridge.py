"""PDF export through the bridge (BridgePdfRenderer): the payload, the footer, error mapping, auth,
defaults, one render at a time, and /api/pdf in the desktop app."""

import asyncio
import base64
import threading
import time
from urllib.parse import parse_qs, urlsplit

import pytest
from deltadeck.api.app import create_app
from deltadeck.config import Settings
from deltadeck.desktop import BridgeClient, BridgePdfRenderer
from deltadeck.pdf import MARGINS_MM, NAV_TIMEOUT_MS, READY_TIMEOUT_MS, PdfError, PdfJob
from fastapi.testclient import TestClient
from helpers.bridge import FAKE_PDF, TOKEN, FakeBridge, ok_pdf
from helpers.fs import write
from helpers.server import free_port

JOB = PdfJob(path="sub/my doc.md", display_path="repo/sub/my doc.md", title="my doc.md", paper="letter",
             orientation="auto", toc=True)


def test_pdf_success_and_payload():
    with FakeBridge(ok_pdf) as br:
        data, errors = asyncio.run(BridgePdfRenderer(4321, br.client()).render(JOB))
        assert data == FAKE_PDF and errors == {"mermaid": 1, "images": 0, "orientation": "landscape"}
        req = br.requests[0]
        assert req["path"] == "/pdf"
        b = req["body"]
        u = urlsplit(b["url"])
        assert (u.scheme, u.netloc, u.path) == ("http", "127.0.0.1:4321", "/print")
        assert parse_qs(u.query) == {"p": ["sub/my doc.md"], "paper": ["letter"], "orientation": ["auto"],
                                     "toc": ["1"]}
        assert b["paper"] == "letter" and b["orientation"] == "auto"
        assert b["margins_mm"] == MARGINS_MM == {"top": 18, "bottom": 16, "left": 16, "right": 16}
        assert b["ready_timeout_ms"] == READY_TIMEOUT_MS == 45000 and b["nav_timeout_ms"] == NAV_TIMEOUT_MS == 20000
        assert '<span class="title"></span>' in b["header_template"]
        assert "repo/sub/my doc.md" in b["footer_template"] and 'class="pageNumber"' in b["footer_template"]
        assert set(b) == {"url", "paper", "orientation", "header_template", "footer_template", "margins_mm",
                          "ready_timeout_ms", "nav_timeout_ms"}


def test_pdf_footer_escaped():
    with FakeBridge(ok_pdf) as br:
        job = PdfJob(path="a.md", display_path="<script>x</script>.md", title="<b>")
        asyncio.run(BridgePdfRenderer(1, br.client()).render(job))
        foot = br.requests[0]["body"]["footer_template"]
        assert "<script>" not in foot and "&lt;script&gt;" in foot


@pytest.mark.parametrize("answer,status,detail", [
    ((200, {"error": {"status": 504, "detail": "timed out loading the print page"}}), 504, "timed out loading"),
    ((200, {"error": {"status": 504, "detail": "document did not finish rendering within 45s"}}), 504, "45s"),
    ((200, {"error": {"status": 503, "detail": "print page unavailable (HTTP 404)"}}), 503, "HTTP 404"),
    ((200, {"error": {"status": 502, "detail": "print page could not render the document: boom"}}), 502, "boom"),
    ((200, {"error": {"status": 500, "detail": "PDF export failed: Error: x"}}), 500, "Error: x"),
    ((200, {"error": {"status": 418, "detail": "odd"}}), 500, "odd"),
    ((200, {"error": "garbage"}), 500, "PDF export failed"),
    ((200, {"pdf_base64": "not base64!!", "errors": {}}), 500, "no PDF"),
    ((200, {"pdf_base64": base64.b64encode(b"<html>").decode(), "errors": {}}), 500, "no PDF"),
    (ok_pdf(None, None, fatal="parse error"), 502, "parse error"),
    ((400, {"detail": "url must be same-origin"}), 500, "same-origin"),
    ((405, {}), 503, "HTTP 405"),
])
def test_pdf_error_mapping(answer, status, detail):
    with FakeBridge(lambda p, b: answer) as br:
        with pytest.raises(PdfError) as ei:
            asyncio.run(BridgePdfRenderer(1, br.client()).render(JOB))
        assert ei.value.status == status and detail in ei.value.detail, (ei.value.status, ei.value.detail)


def test_pdf_auth_and_unreachable():
    with FakeBridge(ok_pdf) as br:
        with pytest.raises(PdfError) as ei:
            asyncio.run(BridgePdfRenderer(1, br.client("w" * 43)).render(JOB))
        assert ei.value.status == 503 and "token" in ei.value.detail
    with pytest.raises(PdfError) as ei:
        asyncio.run(BridgePdfRenderer(1, BridgeClient(f"http://127.0.0.1:{free_port()}", TOKEN)).render(JOB))
    assert ei.value.status == 503


def test_pdf_missing_orientation_defaults():
    with FakeBridge(lambda p, b: (200, {"pdf_base64": base64.b64encode(FAKE_PDF).decode(), "title": ""})) as br:
        _, errors = asyncio.run(BridgePdfRenderer(1, br.client()).render(
            PdfJob(path="a.md", display_path="a.md", title="a", orientation="landscape")))
        assert errors == {"orientation": "landscape"}


def test_pdf_renders_serialised():
    active, peak = [0], [0]
    lock = threading.Lock()

    def answer(p, b):
        with lock:
            active[0] += 1
            peak[0] = max(peak[0], active[0])
        time.sleep(0.2)
        with lock:
            active[0] -= 1
        return ok_pdf(p, b)

    with FakeBridge(answer) as br:
        r = BridgePdfRenderer(1, br.client())

        async def go():
            await asyncio.gather(*(r.render(JOB) for _ in range(3)))

        asyncio.run(go())
    assert peak[0] == 1 and len(br.requests) == 3


def test_api_pdf_in_desktop_app(tmp_path, root):
    write(root / "doc.md", "# T\n")
    ui = tmp_path / "ui"
    write(ui / "print.html", "<html></html>")
    write(ui / "index.html", "<html></html>")
    with FakeBridge(ok_pdf) as br:
        s = Settings.make(str(root), ui_dir=str(ui), watch=False, reconcile_interval=0, desktop=True,
                          bridge_url=br.url, bridge_token=TOKEN, data_dir=str(tmp_path / "data"))
        app = create_app(s)
        assert isinstance(app.state.pdf, BridgePdfRenderer)
        with TestClient(app, base_url="http://127.0.0.1") as c:
            r = c.get("/api/pdf", params={"path": "doc.md"})
            assert r.status_code == 200 and r.content == FAKE_PDF
            assert r.headers["X-PDF-Orientation"] == "landscape" and r.headers["X-PDF-Mermaid-Errors"] == "1"
            br.answer = lambda p, b: (200, {"error": {"status": 504, "detail": "timed out loading the print page"}})
            r = c.get("/api/pdf", params={"path": "doc.md"})
            assert r.status_code == 504 and r.json()["detail"] == "timed out loading the print page"
        u = urlsplit(br.requests[0]["body"]["url"])
        assert u.netloc == f"127.0.0.1:{s.port}" and parse_qs(u.query)["p"] == ["doc.md"]
