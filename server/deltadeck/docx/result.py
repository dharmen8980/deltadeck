"""What the .docx pipeline returns, and the error it raises (an HttpError: 413, 422 or 503)."""

from __future__ import annotations

from dataclasses import dataclass, field

from ..core.errors import HttpError

BLOCK_ENTRY_BYTES = 64  # what one `blocks` entry is counted as in the cache's byte budget


class DocxError(HttpError):
    pass


@dataclass
class DocxResult:
    html: str | None  # None: converted without images (markdown only)
    markdown: str
    blocks: list[list[int]]  # 1-based [start, end] markdown lines of each top-level HTML element
    warnings: list[str] = field(default_factory=list)
    truncated: bool = False
    images: int = 0  # embedded as data: URIs
    images_dropped: int = 0  # over the limits or an unsupported format (alt text kept)

    def nbytes(self) -> int:
        return len(self.html or "") + len(self.markdown) + BLOCK_ENTRY_BYTES * len(self.blocks)
