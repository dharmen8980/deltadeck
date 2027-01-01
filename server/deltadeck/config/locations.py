"""Where the built UI and the data dir are: a wheel install vs a source checkout."""

from __future__ import annotations

import os
from pathlib import Path

import deltadeck

# the package root (deltadeck/), whichever module of the package reads it
PKG_DIR = Path(deltadeck.__file__).resolve().parent
# server/deltadeck -> <repo>; only meaningful in a source checkout (or editable install)
REPO_DIR = PKG_DIR.parents[1]


def in_source_checkout(repo: Path = REPO_DIR) -> bool:
    return (repo / "pyproject.toml").is_file() and (repo / "server" / "deltadeck").is_dir()


def find_ui_dir(pkg: Path = PKG_DIR, repo: Path = REPO_DIR) -> str:
    """The built UI: <package>/ui in a wheel (pip / uvx install), else the checkout's web/out.
    When neither exists, web/out is returned so the 'UI not built' hint names it."""
    bundled = pkg / "ui"
    if (bundled / "index.html").is_file():
        return str(bundled)
    return str(repo / "web" / "out")


def default_data_dir(repo: Path = REPO_DIR) -> str:
    """.data in a source checkout; else a per-user folder (an installed package dir, e.g. a uvx
    cache, is no place for history and trash)."""
    if in_source_checkout(repo):
        return str(repo / ".data")
    base = os.environ.get("XDG_DATA_HOME") or str(Path.home() / ".local" / "share")
    return str(Path(base) / "deltadeck")


DEFAULT_UI_DIR = find_ui_dir()
# editing (tier 3, on unless --read-only)
DEFAULT_DATA_DIR = default_data_dir()
