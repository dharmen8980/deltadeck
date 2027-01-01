"""Route paths and the prefix tests of the gated areas. Values must match the client's routes
(web/src/lib/api/routes.ts): never change one without changing the web side."""

from __future__ import annotations

API_CONFIG = "/api/config"
API_TREE = "/api/tree"
API_HIDDEN = "/api/hidden"
API_FILE = "/api/file"
API_CONTENT = "/api/content"
API_TEXT = "/api/text"
API_RAW = "/api/raw"
API_CSV = "/api/csv"
API_XLSX = "/api/xlsx"
API_DOCX = "/api/docx"
API_PDF = "/api/pdf"
API_SEARCH = "/api/search"
API_COMPLETE = "/api/complete"
API_EVENTS = "/api/events"
API_GIT_STATUS = "/api/git/status"
API_GIT_FILE = "/api/git/file"
API_GIT_BLAME = "/api/git/blame"
REST = "/{rest:path}"  # suffix of a catch-all route (the JSON 404s)
API_REST = "/api" + REST

EDIT_PREFIX = "/api/edit"  # editing; served by a root's app, EditGate-guarded
EDIT_UPLOAD = EDIT_PREFIX + "/upload"  # the one multipart route
ROOTS_PREFIX = "/api/roots"  # folder switching; served by the outer RootSwitcher (roots.py), RootGate-guarded
SEEN_PREFIX = "/api/seen"  # "changed since you last looked" history (seen/routes.py); same outer app and gate
HIDING_PREFIX = "/api/hiding"  # per-folder hidden-file settings (hiding/routes.py); same outer app and gate


def under(prefix: str, path: str) -> bool:
    return path == prefix or path.startswith(prefix + "/")


def is_edit_path(path: str) -> bool:
    return under(EDIT_PREFIX, path)


def is_roots_path(path: str) -> bool:
    return under(ROOTS_PREFIX, path)


def is_seen_path(path: str) -> bool:
    return under(SEEN_PREFIX, path)


def is_hiding_path(path: str) -> bool:
    return under(HIDING_PREFIX, path)


def is_gated_path(path: str) -> bool:
    """Paths the outer RootSwitcher serves itself, behind RootGate."""
    return is_roots_path(path) or is_seen_path(path) or is_hiding_path(path)
