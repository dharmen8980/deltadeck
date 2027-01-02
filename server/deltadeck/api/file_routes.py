"""The per-file read routes of a root's app: metadata, content, text chunks, raw bytes, csv,
xlsx, docx and PDF export. Path errors (PathError) and docx/PDF errors are HttpErrors, answered
by the app's handler (deltadeck.api.responses)."""

from __future__ import annotations

import logging
import os
from urllib.parse import quote

from fastapi import FastAPI, Query, Request
from fastapi.responses import FileResponse, JSONResponse, Response

from ..config.settings import Settings
from ..core.hashing import sha256_hex
from ..core.units import MB
from ..docx import limits as docx_limits
from ..docx.cache import convert_cached
from ..fs.filetypes import INLINE_MIME, ext_of, kind_of, mime_of
from ..fs.guard import PathGuard
from ..pdf.job import ORIENTATIONS, PAPERS, PdfJob
from ..readers.delimited import read_csv
from ..readers.table import PAGE_OFFSET_MAX
from ..readers.text import CONTENT_MAX, read_content, text_chunks
from ..readers.xlsx import read_xlsx
from .constants import PDF_CSP, SVG_CSP
from .deps import require_same_site
from .headers import NO_CACHE, NO_STORE
from .messages import METHOD_NOT_ALLOWED
from .paths import (
    API_CONTENT,
    API_CSV,
    API_DOCX,
    API_FILE,
    API_PDF,
    API_RAW,
    API_TEXT,
    API_XLSX,
)
from .responses import detail
from .routing import read_route
from .security import same_site_request

log = logging.getLogger("deltadeck")


def etag_matches(if_none_match: str | None, etag: str) -> bool:
    """An If-None-Match header names this ETag (weak comparison, as RFC 9110 asks for GET) or is "*"."""
    if not if_none_match:
        return False
    tags = [t.strip() for t in if_none_match.split(",")]
    return "*" in tags or etag.removeprefix("W/") in (t.removeprefix("W/") for t in tags)


def register_file_routes(app: FastAPI, settings: Settings, guard: PathGuard, pdf, repo_prefix: str,
                         store=None) -> None:
    """Ignored, user-, dot- and git-hidden files are readable by every route here. Denied files only by
    /api/file, /api/content and /api/text, with reveal=1 on a same-site request while reveal is
    enabled (no-store; read-only but for .env files while editing is on); every other route refuses them."""
    def hidden_reason(rel: str) -> str | None:
        return store.hidden_reason(rel) if store is not None else guard.hidden_reason(rel)

    def gate(request: Request, path: str | None, reveal: str):
        """(Resolved, stat, revealed): revealed when a denied file is shown on request."""
        want = reveal in ("1", "true") and settings.allow_reveal and same_site_request(request)
        r, st = guard.resolve_file(path, allow="denied" if want else "ignored")
        revealed = want and "deny" in (guard.hidden_reason(r.rel), guard.hidden_reason(guard.rel_of(r.real)))
        if revealed:
            log.info("showing protected file %s on request", r.rel)
        return r, st, revealed

    def reply(body: dict, revealed: bool):
        return JSONResponse(body, headers=NO_STORE) if revealed else body

    def meta(rel, real, st, revealed=False):
        name = os.path.basename(rel)
        kind = kind_of(name, real)
        out = {"path": rel, "name": name, "size": st.st_size, "mtime": st.st_mtime_ns / 1e9,
               "kind": kind, "ext": ext_of(name), "mime": mime_of(name, kind)}
        if (h := "deny" if revealed else hidden_reason(rel)) is not None:
            out["hidden"] = h
        if revealed and settings.allow_edit and real == os.path.join(guard.root, *rel.split("/")) \
                and guard.is_editable_secret(name):
            out["editable"] = True  # a .env file: the editor saves it (Editor.save, no history kept)
        return out

    @read_route(app, API_FILE)
    def api_file(request: Request, path: str | None = None, reveal: str = "0"):
        r, st, revealed = gate(request, path, reveal)
        return reply(meta(r.rel, r.real, st, revealed), revealed)

    @read_route(app, API_CONTENT)
    def api_content(request: Request, path: str | None = None, reveal: str = "0"):
        r, st, revealed = gate(request, path, reveal)
        if st.st_size > CONTENT_MAX:
            return detail(413, "file too large for full content; use /api/text", size=st.st_size)
        data, text = read_content(r.real)
        if text is None:
            return detail(413, "file too large", size=len(data))
        return reply({"path": r.rel, "text": text,
                      "size": len(data), "truncated": False, "sha256": sha256_hex(data),
                      "mtime": st.st_mtime_ns / 1e9}, revealed)

    @read_route(app, API_TEXT)
    def api_text(request: Request, path: str | None = None, start: int | None = Query(None, ge=0),
                 length: int | None = Query(None, ge=0), line: int | None = Query(None, ge=1), reveal: str = "0"):
        r, st, revealed = gate(request, path, reveal)
        res = text_chunks(r.real, st.st_size, start=start, length=length, line=line)
        out = {"path": r.rel, **res}
        if line is not None:
            out["line"] = line
        return reply(out, revealed)

    @read_route(app, API_RAW)
    def api_raw(request: Request, path: str | None = None):
        r, st = guard.resolve_file(path, allow="ignored")
        name = os.path.basename(r.rel)
        ext = ext_of(name)
        headers = {"X-Content-Type-Options": "nosniff", **NO_CACHE}
        if ext in INLINE_MIME:
            if ext == "svg":
                headers["Content-Security-Policy"] = SVG_CSP
            elif ext == "pdf":
                headers["Content-Security-Policy"] = PDF_CSP
            res = FileResponse(r.real, media_type=INLINE_MIME[ext], filename=name,
                               content_disposition_type="inline", headers=headers, stat_result=st)
        else:
            res = FileResponse(r.real, media_type="application/octet-stream", filename=name,
                               content_disposition_type="attachment", headers=headers, stat_result=st)
        # no-cache: the browser asks again each time; an unchanged file is answered 304 without its bytes
        if etag_matches(request.headers.get("if-none-match"), res.headers["etag"]):
            keep = ("etag", "last-modified", "cache-control", "x-content-type-options", "content-security-policy")
            return Response(status_code=304, headers={k: v for k, v in res.headers.items() if k in keep})
        return res

    @read_route(app, API_CSV)
    def api_csv(path: str | None = None, offset: int = Query(0, ge=0, le=PAGE_OFFSET_MAX)):
        """The header and one page of data rows from data row `offset` (0-based)."""
        r, _st = guard.resolve_file(path, allow="ignored")
        ext = ext_of(r.rel)
        if ext not in ("csv", "tsv"):
            return detail(400, "not a csv/tsv file")
        return {"path": r.rel, **read_csv(r.real, ext, offset)}

    @read_route(app, API_XLSX)
    def api_xlsx(path: str | None = None, sheet: int = Query(0, ge=0, le=100_000),
                 offset: int = Query(0, ge=0, le=PAGE_OFFSET_MAX)):
        """Every sheet's name and row count, and one page of sheet `sheet` (index, clamped)."""
        r, _st = guard.resolve_file(path, allow="ignored")
        if ext_of(r.rel) != "xlsx":
            return detail(400, "not an xlsx file")
        try:
            return {"path": r.rel, **read_xlsx(r.real, sheet, offset)}
        except Exception as e:  # noqa: BLE001 - a corrupt workbook raises anything
            return detail(422, f"could not read workbook: {type(e).__name__}")

    @read_route(app, API_DOCX)
    def api_docx(path: str | None = None, fmt: str = Query("html", alias="format")):
        """A .docx converted once (cached): sanitized HTML for display plus markdown (search, change
        tracking). format=markdown skips the HTML and the images (the change tracker's fetch)."""
        r, st = guard.resolve_file(path, allow="ignored")
        if ext_of(r.rel) != "docx":
            return detail(400, "not a .docx file")
        if fmt not in ("html", "markdown"):
            return detail(400, "format must be html or markdown")
        if st.st_size > docx_limits.DOCX_MAX:
            return detail(413, f"document larger than {docx_limits.DOCX_MAX // MB} MB", size=st.st_size)
        try:
            res = convert_cached(r.real, images=fmt == "html", st=st)
        except OSError:
            return detail(404, "could not read the file")
        out = {"path": r.rel, "markdown": res.markdown, "blocks": res.blocks, "warnings": res.warnings,
               "truncated": res.truncated, "images": res.images, "images_dropped": res.images_dropped,
               "size": st.st_size, "mtime": st.st_mtime_ns / 1e9}
        if fmt == "html":
            out["html"] = res.html
        return out

    @app.head(API_PDF)
    def api_pdf_head():
        # HEAD would have to render to report the real length; answer it without a render.
        return detail(405, METHOD_NOT_ALLOWED, headers={"Allow": "GET"})

    @app.get(API_PDF)
    async def api_pdf(request: Request, path: str | None = None, paper: str = "a4",
                      orientation: str = "portrait", toc: str = "0"):
        # Each export drives a headless Chrome: refuse cross-site triggers (e.g. an <img> on
        # some web page pointing here). The response is unreadable cross-origin anyway.
        require_same_site(request, "cross-site PDF export requests are refused")
        r, st = guard.resolve_file(path, allow="ignored")
        name = os.path.basename(r.rel)
        kind = kind_of(name, r.real)
        if kind not in ("markdown", "mermaid", "docx"):
            return detail(400, "PDF export is only available for markdown, mermaid and docx files")
        paper, orientation = paper.lower(), orientation.lower()
        if paper not in PAPERS or orientation not in ORIENTATIONS or toc not in ("0", "1", "true", "false"):
            return detail(400, "paper must be a4|letter, orientation portrait|landscape, toc 0|1")
        if st.st_size > (docx_limits.DOCX_MAX if kind == "docx" else CONTENT_MAX):
            return detail(413, "file too large to export", size=st.st_size)
        if not os.path.isfile(os.path.join(settings.ui_dir, "print.html")):
            return detail(503, "UI build not found; run 'npm run build' in web/")
        job = PdfJob(path=r.rel, display_path=f"{repo_prefix}{r.rel}", title=name, paper=paper,
                     orientation=orientation, toc=toc in ("1", "true"))
        data, errors = await pdf.render(job)
        stem = name.rsplit(".", 1)[0] if "." in name.lstrip(".") else name
        fname = f"{stem}.pdf"
        ascii_name = "".join(c if c.isascii() and c.isprintable() and c not in '"\\;' else "_" for c in fname)
        headers = {"Content-Disposition": f'attachment; filename="{ascii_name}"; '
                                          f"filename*=UTF-8''{quote(fname, safe='')}",
                   **NO_STORE,
                   "X-PDF-Mermaid-Errors": str(int(errors.get("mermaid", 0) or 0)),
                   "X-PDF-Image-Errors": str(int(errors.get("images", 0) or 0)),
                   "X-PDF-Orientation": str(errors.get("orientation") or orientation)}
        return Response(content=data, media_type="application/pdf", headers=headers)
