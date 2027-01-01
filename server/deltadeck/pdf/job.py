"""One PDF export: what to print (PdfJob), the /print URL for it, the page options and the
printToPDF header and footer."""

from __future__ import annotations

import html
from dataclasses import dataclass
from urllib.parse import urlencode

from ..core.errors import HttpError

PAPERS = {"a4", "letter"}
ORIENTATIONS = {"portrait", "landscape", "auto"}  # auto: landscape for wide diagrams
# Same values as the @page rule the /print page writes (see web/src/app/print).
MARGINS_MM = {"top": 18, "bottom": 16, "left": 16, "right": 16}
MARGINS = {k: f"{v}mm" for k, v in MARGINS_MM.items()}


class PdfError(HttpError):
    pass


@dataclass
class PdfJob:
    path: str  # canonical root-relative path (from PathGuard)
    display_path: str  # repo_prefix + path, shown in the footer
    title: str
    paper: str = "a4"
    orientation: str = "portrait"
    toc: bool = False


def print_url(origin: str, job: PdfJob) -> str:
    q = {"p": job.path, "paper": job.paper, "orientation": job.orientation, "toc": "1" if job.toc else "0"}
    return f"{origin}/print?{urlencode(q)}"


# Chrome fills `<span class="title">` with document.title, which the print page sets to __PDF_TITLE__:
# lets a renderer send the header before the page has picked its title (desktop bridge).
TITLE_SPAN = '<span class="title"></span>'


def pdf_templates(job: PdfJob, *, title_html: str | None = None) -> tuple[str, str]:
    """Header/footer templates for printToPDF: title (escaped, or `title_html` as-is) / path + page n of m."""
    style = ("font-family: -apple-system, 'Helvetica Neue', Arial, sans-serif; font-size: 8px; "
             "color: #6b7280; width: 100%; padding: 0 16mm; display: flex; gap: 8px;")
    ell = "overflow: hidden; text-overflow: ellipsis; white-space: nowrap;"
    title = html.escape(job.title) if title_html is None else title_html
    header = (f'<div style="{style}"><span style="{ell} flex: 1;">{title}</span></div>')
    footer = (f'<div style="{style}"><span style="{ell} flex: 1;">{html.escape(job.display_path)}</span>'
              '<span style="white-space: nowrap;">page <span class="pageNumber"></span> of '
              '<span class="totalPages"></span></span></div>')
    return header, footer
