"""The /api/config body, shared by a root's app and the no-folder app (RootSwitcher)."""

from __future__ import annotations

import os
from typing import TYPE_CHECKING

from .. import __version__
from .constants import MAX_UPLOAD_FILES

if TYPE_CHECKING:
    from ..config.settings import Settings
    from ..edit import Editor
    from ..hiding import Hiding


def find_repo_prefix(root: str) -> str:
    cur = root
    while True:
        if os.path.lexists(os.path.join(cur, ".git")):
            rel = os.path.relpath(root, cur)
            return "" if rel == "." else rel.replace(os.sep, "/") + "/"
        parent = os.path.dirname(cur)
        if parent == cur:
            return ""
        cur = parent


def config_payload(settings: Settings, *, root_present: bool, editor: Editor | None, git_enabled: bool,
                   repo_prefix: str = "", hiding: Hiding | None = None) -> dict:
    """The /api/config body shared by a root's app and the no-folder app (RootSwitcher); the
    caller adds the request-dependent tokens. hiding: the folder's hidden-file settings (whether
    they can be changed). ignore_patterns: the client's pre-check of new names (the server's
    path-aware check decides)."""
    root = settings.root if root_present else None
    ignore = list(settings.ignore)
    deny_lifted, _ = settings.deny_split()
    return {"root_name": os.path.basename(root) if root else None, "repo_prefix": repo_prefix,
            "search_max_bytes": settings.search_max_bytes, "version": __version__,
            "edit_enabled": editor is not None, "edit_off_reason": settings.edit_off_reason or None,
            "deny_patterns": list(settings.deny), "deny_except_patterns": list(settings.deny_except),
            "deny_lifted_patterns": list(deny_lifted),
            "ignore_patterns": ignore, "upload_ext": list(settings.upload_ext),
            "upload_max_bytes": settings.upload_max_bytes, "edit_max_bytes": settings.edit_max_bytes,
            "upload_max_files": MAX_UPLOAD_FILES, "root_path": root, "no_root": not root_present,
            "root_switch_enabled": False, "git_enabled": git_enabled, "desktop": settings.desktop,
            "reveal_enabled": settings.allow_reveal,
            "hiding_enabled": hiding.enabled if hiding is not None else False}
