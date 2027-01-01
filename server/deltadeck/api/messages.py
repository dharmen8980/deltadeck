"""Error details shared by several routes or answered by the gates. Tests and the client match
some of them verbatim: never reword one."""

from __future__ import annotations

METHOD_NOT_ALLOWED = "Method Not Allowed"
NOT_FOUND = "Not Found"
INVALID_FORWARDED_HOST = "Invalid forwarded host"
BODY_TOO_LARGE = "request body too large"
BAD_CONTENT_LENGTH = "invalid content-length"
NO_FOLDER_SELECTED = "no folder selected"
CROSS_SITE_REFUSED = "cross-site requests are refused"  # RootGate and /api/hiding*
ORIGIN_REFUSED = "requests from this origin are refused"

EDITING_DISABLED = "editing disabled"
EDIT_TOKEN_REFUSED = "missing or invalid edit token"
EDIT_CROSS_SITE_REFUSED = "cross-site edit requests are refused"
EDIT_ORIGIN_REFUSED = "edit requests from this origin are refused"

ROOT_TOKEN_REFUSED = "missing or invalid root token"
ROOTS_LOCKED = "folder switching disabled (--lock-root)"


def content_type_must_be(want: bytes) -> str:
    return f"content-type must be {want.decode()}"
