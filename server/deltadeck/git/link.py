"""Detecting the repository of a root: GitLink (once per server, retried after a timeout) and
open_repo (the work tree that contains the root, if git may be used there)."""

from __future__ import annotations

import logging
import os
import sys
import threading
import time
from http import HTTPStatus

from ..config.settings import Settings
from ..fs.guard import PathGuard
from ..fs.pathnames import canonical_path
from .constants import (
    DETECT_LINES,
    DETECT_OUTPUT_MAX,
    DETECT_RETRY_S,
    DETECT_TIMEOUT,
    SAFE_CONFIG,
)
from .exe import base_env, find_git
from .process import GitError, config_env, run_git
from .repo import GitRepo

log = logging.getLogger("deltadeck")


class GitLink:
    """The GitRepo of one root, detected on first use (thread-safe). The answer is kept for the
    life of the server, except a detection that timed out: git can block on something that goes
    away (macOS holds a process that touches a privacy-protected folder - Desktop, Documents,
    Downloads - until the user answers the access prompt, e.g. a worktree whose .git lives outside
    the chosen folder), so that is tried again DETECT_RETRY_S later instead."""

    def __init__(self, settings: Settings, guard: PathGuard):
        self.settings = settings
        self.guard = guard
        self._lock = threading.Lock()
        self._done = False
        self._retry_at = 0.0  # monotonic time of the next try after a timeout
        self._repo: GitRepo | None = None

    def repo(self) -> GitRepo | None:
        with self._lock:
            if not self._done and time.monotonic() >= self._retry_at:
                try:
                    self._repo = open_repo(self.settings, self.guard)
                    self._done = True
                except DetectTimeout as e:
                    self._repo = None
                    self._retry_at = time.monotonic() + DETECT_RETRY_S
                    log.warning("git: detection timed out for %s (%s); trying again in %.0f s%s",
                                self.settings.root, e, DETECT_RETRY_S,
                                " - is a macOS privacy prompt (folder access) waiting for an answer?"
                                if sys.platform == "darwin" else "")
                except Exception:  # never let detection break the viewer
                    log.exception("git: detection failed for %s", self.settings.root)
                    self._repo = None
                    self._done = True
            return self._repo


class DetectTimeout(Exception):
    """open_repo: git did not answer in DETECT_TIMEOUT (GitLink retries later)."""


def open_repo(settings: Settings, guard: PathGuard) -> GitRepo | None:
    """The git work tree containing the root, or None (git off or missing, not a repo, the root
    inside .git, a repo git refuses to use, e.g. owned by another user). DetectTimeout when git
    took longer than DETECT_TIMEOUT."""
    exe = find_git(settings.git)
    if exe is None or settings.root is None:
        return None
    env = config_env(base_env(exe), SAFE_CONFIG)
    try:
        rc, out, err = run_git(exe, ["--no-pager", "rev-parse", "--is-inside-work-tree", "--show-toplevel",
                                     "--show-object-format"],
                               cwd=settings.root, env=env, timeout=DETECT_TIMEOUT, limit=DETECT_OUTPUT_MAX)
    except GitError as e:
        if e.status == HTTPStatus.GATEWAY_TIMEOUT:
            raise DetectTimeout(e.detail) from None
        log.info("git: disabled for %s: %s", settings.root, e.detail)
        return None
    lines = os.fsdecode(out).splitlines()
    if rc != 0 or len(lines) < DETECT_LINES or lines[0].strip() != "true":
        if rc != 0 and b"dubious ownership" in err:
            log.info("git: %s is owned by another user; git features are off for it", settings.root)
        return None
    top = canonical_path(lines[1].strip())
    root = settings.root
    try:
        inside = os.path.commonpath([root, top]) == top
    except ValueError:
        inside = False
    if not inside:
        return None  # e.g. core.worktree pointing somewhere else
    rel = os.path.relpath(root, top)
    prefix = "" if rel == "." else rel.replace(os.sep, "/") + "/"
    if prefix and any(c in ("..", "", ".") for c in prefix.rstrip("/").split("/")):
        return None
    if ".git" in prefix.rstrip("/").split("/"):
        return None  # the root is inside a .git folder (git says it is not a work tree anyway)
    return GitRepo(exe, top, prefix, guard, lines[2].strip())
