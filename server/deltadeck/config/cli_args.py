"""The command line: flags, and the Settings they make with the environment and state.json."""

from __future__ import annotations

import argparse
import os

from ..core.units import MB
from ..fs.pathnames import canonical_path
from .defaults import (
    DEFAULT_HISTORY_KEEP,
    DEFAULT_PORT,
    DEFAULT_SEARCH_MAX_FILES,
    DEFAULT_SEARCH_MAX_MB,
    DEFAULT_SEARCH_MAX_TOTAL_MB,
    DEFAULT_UPLOAD_EXT,
    DEFAULT_UPLOAD_MAX_MB,
)
from .env import env_var, float_env, split_env, truthy
from .locations import DEFAULT_DATA_DIR, DEFAULT_UI_DIR
from .settings import Settings
from .state import load_state


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(
        prog="deltadeck",
        description="DeltaDeck: browse, review and edit a folder of docs (always binds 127.0.0.1).",
    )
    p.add_argument("--root", help="folder to browse (env DELTADECK_ROOT; default: the last folder chosen "
                                  "in the browser, else none - choose one in the browser)")
    p.add_argument("--port", type=int, help=f"port (env DELTADECK_PORT, default {DEFAULT_PORT})")
    p.add_argument("--deny", action="append", default=[], metavar="PATTERN",
                   help="extra deny (protected, read-only) pattern, besides the built-in .env, .env.*, *.pem and *.key "
                        "(repeatable; env DELTADECK_DENY comma-separated)")
    p.add_argument("--no-default-deny", action="store_true",
                   help="drop the built-in deny patterns (.env, .env.*, *.pem, *.key)")
    p.add_argument("--ignore", action="append", default=[], metavar="PATTERN",
                   help="extra ignore pattern, always applied, besides the built-in .git, .DS_Store, node_modules, "
                        "__pycache__, .venv and venv (repeatable; env DELTADECK_IGNORE comma-separated)")
    p.add_argument("--search-max-mb", type=float,
                   help="max file size indexed for search, MB (env DELTADECK_SEARCH_MAX_MB, default 2)")
    p.add_argument("--search-max-files", type=int,
                   help=f"max files content-indexed in all (env DELTADECK_SEARCH_MAX_FILES, "
                        f"default {DEFAULT_SEARCH_MAX_FILES})")
    p.add_argument("--search-max-total-mb", type=float,
                   help="max total size of the content-indexed files, MB (env DELTADECK_SEARCH_MAX_TOTAL_MB, "
                        f"default {DEFAULT_SEARCH_MAX_TOTAL_MB:g})")
    p.add_argument("--ui-dir", help=f"built UI directory (default {DEFAULT_UI_DIR})")
    p.add_argument("--read-only", action="store_true", default=None,
                   help="turn off editing and file management (env DELTADECK_READ_ONLY=1; default: files open read-only, with an Edit button)")
    p.add_argument("--allow-edit", action="store_true", default=None, help=argparse.SUPPRESS)  # default now
    p.add_argument("--data-dir", help=f"history/trash/audit store (env DELTADECK_DATA_DIR, default {DEFAULT_DATA_DIR})")
    p.add_argument("--history-keep", type=int, help=f"versions kept per file (default {DEFAULT_HISTORY_KEEP})")
    p.add_argument("--upload-max-mb", type=float, help=f"max upload size per file, MB (default {DEFAULT_UPLOAD_MAX_MB:g})")
    p.add_argument("--upload-ext", action="append", default=None, metavar="EXT",
                   help="allowed upload extension (repeatable or comma-separated; replaces the default list)")
    p.add_argument("--lock-root", action="store_true", default=None,
                   help="do not let the browser switch folders (env DELTADECK_LOCK_ROOT=1; needs a root)")
    p.add_argument("--desktop", action="store_true", default=None,
                   help="run as the desktop app's server (env DELTADECK_DESKTOP=1; needs DELTADECK_BRIDGE_URL "
                        "and DELTADECK_BRIDGE_TOKEN; prints DELTADECK_READY <url> and exits when stdin closes)")
    p.add_argument("--rescan-interval", type=float, metavar="SECONDS",
                   help="backstop directory pass, catches creates/deletes/renames the watcher missed "
                        "(env DELTADECK_RESCAN_INTERVAL; default 300, 60 on a network volume; 0 = off)")
    p.add_argument("--full-rescan-interval", type=float, metavar="SECONDS",
                   help="backstop full pass, also catches in-place edits the watcher missed "
                        "(env DELTADECK_FULL_RESCAN_INTERVAL; default 1800, 600 on a network volume; 0 = off)")
    p.add_argument("--rescan-when-idle", action="store_true", default=None,
                   help="keep the backstop passes running while no browser is connected "
                        "(env DELTADECK_RESCAN_WHEN_IDLE=1; default: paused, one pass on reconnect)")
    p.add_argument("--git", metavar="PATH|off",
                   help="git executable for the read-only git views, or 'off' (env DELTADECK_GIT; "
                        "default: found on PATH and the usual install locations)")
    p.add_argument("--no-reveal", action="store_true", default=None,
                   help="never show deny-listed files, not even on request (so .env files cannot be edited), and leave "
                        "them out of the hidden-files listing (env DELTADECK_NO_REVEAL=1)")
    return p


def settings_from_args(argv: list[str] | None = None, env: dict | None = None) -> Settings:
    """Root: --root > DELTADECK_ROOT > last_root of state.json (if still a folder) > None."""
    env = os.environ if env is None else env
    a = build_parser().parse_args(argv)
    data_dir = a.data_dir or env_var(env, "DATA_DIR") or DEFAULT_DATA_DIR
    root, source = a.root, "cli"
    if not root:
        root, source = env_var(env, "ROOT") or None, "env"
    if not root:
        last = load_state(canonical_path(data_dir))["last_root"]
        root, source = (last, "state") if last and os.path.isdir(last) else (None, "")
    port = a.port if a.port is not None else int(env_var(env, "PORT") or DEFAULT_PORT)
    desktop = bool(a.desktop) or truthy(env_var(env, "DESKTOP"))
    mb = a.search_max_mb if a.search_max_mb is not None else float(
        env_var(env, "SEARCH_MAX_MB") or DEFAULT_SEARCH_MAX_MB)
    max_files = a.search_max_files if a.search_max_files is not None else int(
        env_var(env, "SEARCH_MAX_FILES") or DEFAULT_SEARCH_MAX_FILES)
    total_mb = a.search_max_total_mb if a.search_max_total_mb is not None else float(
        env_var(env, "SEARCH_MAX_TOTAL_MB") or DEFAULT_SEARCH_MAX_TOTAL_MB)
    rescan = a.rescan_interval if a.rescan_interval is not None else float_env(env, "RESCAN_INTERVAL")
    full_rescan = a.full_rescan_interval if a.full_rescan_interval is not None else float_env(
        env, "FULL_RESCAN_INTERVAL")
    return Settings.make(
        root,
        port=port,
        reconcile_interval=None if rescan is None else max(0.0, rescan),
        full_reconcile_interval=None if full_rescan is None else max(0.0, full_rescan),
        rescan_when_idle=bool(a.rescan_when_idle) or truthy(env_var(env, "RESCAN_WHEN_IDLE")),
        deny=list(a.deny) + split_env(env_var(env, "DENY")),
        ignore=list(a.ignore) + split_env(env_var(env, "IGNORE")),
        no_default_deny=a.no_default_deny,
        search_max_bytes=int(mb * MB),
        search_max_files=max(1, max_files),
        search_max_total_bytes=max(1, int(total_mb * MB)),
        ui_dir=a.ui_dir or DEFAULT_UI_DIR,
        allow_edit=not (bool(a.read_only) or truthy(env_var(env, "READ_ONLY"))),
        data_dir=data_dir,
        history_keep=a.history_keep if a.history_keep is not None else DEFAULT_HISTORY_KEEP,
        upload_max_bytes=int((a.upload_max_mb if a.upload_max_mb is not None else DEFAULT_UPLOAD_MAX_MB)
                             * MB),
        upload_ext=tuple(e for v in a.upload_ext for e in split_env(v)) if a.upload_ext else DEFAULT_UPLOAD_EXT,
        lock_root=bool(a.lock_root) or truthy(env_var(env, "LOCK_ROOT")),
        root_source=source,
        desktop=desktop,
        bridge_url=(env_var(env, "BRIDGE_URL") or "").strip() if desktop else "",
        bridge_token=(env_var(env, "BRIDGE_TOKEN") or "").strip() if desktop else "",
        allow_reveal=not (bool(a.no_reveal) or truthy(env_var(env, "NO_REVEAL"))),
        git=(a.git if a.git is not None else env_var(env, "GIT") or "").strip(),
    )
