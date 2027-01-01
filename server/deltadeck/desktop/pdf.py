"""PDF export in desktop mode: the shell's own Chromium renders the print page (no Playwright)."""

from __future__ import annotations

import asyncio
import base64
import binascii
from http import HTTPStatus

from ..pdf import (
    MARGINS_MM,
    NAV_TIMEOUT_MS,
    READY_TIMEOUT_MS,
    TITLE_SPAN,
    PdfError,
    PdfJob,
    pdf_templates,
    print_url,
)
from .bridge import BridgeClient, BridgeError, bridge_detail

PDF_SLACK_S = 60.0  # bridge round trip on top of nav + ready timeouts (printToPDF itself)
PDF_STATUSES = {500, 502, 503, 504}  # error statuses the shell may pass through


class BridgePdfRenderer:
    """PdfRenderer's interface (render/close), rendered by the shell's own Chromium (printToPDF in a
    locked-down hidden window that only reaches this viewer's origin). Jobs are serialised."""

    def __init__(self, port: int, client: BridgeClient):
        self.origin = f"http://127.0.0.1:{port}"
        self.client = client
        self._lock = asyncio.Lock()

    def print_url(self, job: PdfJob) -> str:
        return print_url(self.origin, job)

    def payload(self, job: PdfJob) -> dict:
        # the page title is only known after the page ran: Chrome fills the title span from document.title
        header, footer = pdf_templates(job, title_html=TITLE_SPAN)
        return {"url": self.print_url(job), "paper": job.paper, "orientation": job.orientation,
                "header_template": header, "footer_template": footer, "margins_mm": dict(MARGINS_MM),
                "ready_timeout_ms": READY_TIMEOUT_MS, "nav_timeout_ms": NAV_TIMEOUT_MS}

    async def close(self) -> None:  # nothing held between renders
        return None

    async def render(self, job: PdfJob) -> tuple[bytes, dict]:
        async with self._lock:
            timeout = (READY_TIMEOUT_MS + NAV_TIMEOUT_MS) / 1000 + PDF_SLACK_S
            try:
                status, obj = await self.client.post("/pdf", self.payload(job), timeout=timeout)
            except TimeoutError:
                raise PdfError(504, "timed out waiting for the desktop app to render the PDF")
            except BridgeError as e:
                raise PdfError(503, f"PDF export unavailable: {e.detail}")
            if status != HTTPStatus.OK:
                why = "refused our token" if status == HTTPStatus.UNAUTHORIZED else bridge_detail(obj, status)
                raise PdfError(503 if status in (401, 404, 405) else 500,
                               f"PDF export failed: desktop bridge HTTP {status}: {why}")
            err = obj.get("error")
            if err is not None:
                err = err if isinstance(err, dict) else {}
                st = err.get("status")
                st = st if isinstance(st, int) and st in PDF_STATUSES else 500
                raise PdfError(st, str(err.get("detail") or "PDF export failed")[:500])
            try:
                data = base64.b64decode(obj.get("pdf_base64") or "", validate=True)
            except (binascii.Error, TypeError, ValueError):
                data = b""
            if not data.startswith(b"%PDF-"):
                raise PdfError(500, "PDF export failed: the desktop app returned no PDF")
            errors = obj.get("errors")
            errors = dict(errors) if isinstance(errors, dict) else {}
            if errors.get("fatal"):
                raise PdfError(502, f"print page could not render the document: {errors['fatal']}")
            if errors.get("orientation") not in ("portrait", "landscape"):
                errors["orientation"] = "landscape" if job.orientation == "landscape" else "portrait"
            return data, errors
