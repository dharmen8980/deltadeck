"""Texts a commit names by digest: kept only if the file still hashes to what the UI showed."""

from __future__ import annotations

from ..core.hashing import sha256_hex
from ..readers import read_content


def text_if_digest(real: str, digest: str) -> str | None:
    """The file's text as /api/content serves it (UTF-8, invalid bytes replaced), but only if the
    SHA-256 of its UTF-8 encoding is `digest`, i.e. it is exactly the text the UI showed. None if
    it differs (changed again since), is over the /api/content limit or cannot be read."""
    try:
        _, text = read_content(real)
    except OSError:
        return None
    if text is None:
        return None
    return text if sha256_hex(text) == digest else None


def docx_text_if_digest(real: str, digest: str) -> str | None:
    """text_if_digest for a .docx: the UI snapshots its markdown (deltadeck.docx), not the zip."""
    from ..docx import (  # local: docx pulls in mammoth on first use only
        DocxError,
        convert_cached,
    )

    try:
        text = convert_cached(real, images=False).markdown
    except (DocxError, OSError):
        return None
    return text if sha256_hex(text) == digest else None
