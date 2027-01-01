"""SHA-256 helpers (hex digests) and the chunk size used to stream file copies."""

from __future__ import annotations

import hashlib
from typing import BinaryIO

from .units import MB

COPY_CHUNK = 1 * MB


def sha256_hex(data: bytes | bytearray | str) -> str:
    """The digest of bytes, or of a str's UTF-8 encoding."""
    return hashlib.sha256(data.encode("utf-8") if isinstance(data, str) else data).hexdigest()


def sha256_stream(f: BinaryIO) -> str:
    """The digest of a seekable binary file's whole content; the file is left at offset 0."""
    h = hashlib.sha256()
    f.seek(0)
    while chunk := f.read(COPY_CHUNK):
        h.update(chunk)
    f.seek(0)
    return h.hexdigest()


def copy_hashed(src: BinaryIO, dst: BinaryIO) -> tuple[str, int]:
    """Copy src (from its current offset) to dst in COPY_CHUNK pieces: (sha256 hex, bytes copied)."""
    h = hashlib.sha256()
    size = 0
    while chunk := src.read(COPY_CHUNK):
        h.update(chunk)
        size += len(chunk)
        dst.write(chunk)
    return h.hexdigest(), size
