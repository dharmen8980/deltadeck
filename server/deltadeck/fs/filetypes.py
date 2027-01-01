"""File kinds and MIME types from a name (and, for unknown extensions, a peek at the content)."""

from __future__ import annotations

import mimetypes

from ..core.units import KB

EXT_KINDS: dict[str, str] = {ext: kind for kind, exts in {
    "markdown": "md markdown",
    "mermaid": "mmd mermaid",
    "image": "png jpg jpeg gif webp svg",
    "pdf": "pdf",
    "json": "json",
    "csv": "csv tsv",
    "xlsx": "xlsx",
    "docx": "docx",
    "code": "py pyi sh bash zsh js mjs cjs jsx ts mts cts tsx yaml yml toml sql ini cfg html htm css scss less "
            "java cs j2 jinja jinja2",
    "text": "log out txt jsonl ndjson",
}.items() for ext in exts.split()}

INLINE_MIME = {
    "png": "image/png", "jpg": "image/jpeg", "jpeg": "image/jpeg", "gif": "image/gif",
    "webp": "image/webp", "svg": "image/svg+xml", "pdf": "application/pdf",
}
BINARY_SNIFF = 8 * KB  # bytes is_binary_file reads looking for a NUL


def ext_of(name: str) -> str:
    base = name.lstrip(".")
    return base.rsplit(".", 1)[1].lower() if "." in base else ""


def is_binary_file(path: str) -> bool:
    try:
        with open(path, "rb") as f:
            return b"\0" in f.read(BINARY_SNIFF)
    except OSError:
        return True


def is_dockerfile(name: str) -> bool:
    """"Dockerfile", "Dockerfile.dev", "app.dockerfile" (any case), like the UI's isDockerfile."""
    lower = name.lower()
    return lower == "dockerfile" or lower.startswith("dockerfile.") or lower.endswith(".dockerfile")


def kind_of(name: str, real_path: str | None = None) -> str:
    ext = ext_of(name)
    kind = EXT_KINDS.get(ext) if ext else None
    if kind:
        return kind  # a known extension wins: Dockerfile.md stays markdown
    if is_dockerfile(name) and (not ext or real_path is None or not is_binary_file(real_path)):
        return "code"  # bare "Dockerfile" skips the binary check, as before
    if not ext:
        return "text"
    if real_path is not None and is_binary_file(real_path):
        return "binary"
    return "text"


def mime_of(name: str, kind: str) -> str:
    ext = ext_of(name)
    if ext in INLINE_MIME:
        return INLINE_MIME[ext]
    if kind in ("markdown", "mermaid", "code", "text", "csv"):
        return {"markdown": "text/markdown", "csv": "text/csv"}.get(kind, "text/plain")
    if kind == "json":
        return "application/json"
    return mimetypes.guess_type(name)[0] or "application/octet-stream"
