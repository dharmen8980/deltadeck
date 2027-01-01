"""Name rules shared by the write guard and uploads."""

from __future__ import annotations

import unicodedata

from ..fs.pathnames import nfc
from .constants import DISGUISE, MAX_NAME_BYTES, MAX_UPLOAD_EXT_BYTES, UNSAFE_UPLOAD


def bad_char(c: str) -> bool:
    return unicodedata.category(c) in ("Cc", "Cs") or c in DISGUISE


def sanitize_upload_name(raw: str) -> str:
    n = (raw or "").replace("\\", "/").split("/")[-1]
    n = nfc(n)
    n = "".join("_" if (bad_char(c) or c in UNSAFE_UPLOAD or unicodedata.category(c) in ("Zl", "Zp", "Cf")
                        or any(x in unicodedata.normalize("NFKC", c) for x in "/\\"))
                else c for c in n)
    n = n.strip().strip(".").strip()
    if "." in n:
        stem, ext = n.rsplit(".", 1)
        stem = stem.rstrip(" .") or "upload"
        n = f"{stem}.{ext}"
    while len(n.encode("utf-8")) > MAX_NAME_BYTES:
        stem, dot, ext = n.rpartition(".")
        if not dot or len(ext.encode()) > MAX_UPLOAD_EXT_BYTES:
            n = n[:-1]
        else:
            n = stem[:-1].rstrip(" .") + "." + ext
    return n or "upload"


def suffixed(name: str, i: int) -> str:
    stem, dot, ext = name.rpartition(".")
    if not dot or not stem:
        return f"{name}-{i}"
    return f"{stem}-{i}.{ext}"
