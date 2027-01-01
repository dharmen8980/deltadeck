"""The repository of one root: GitRepo runs every git call (sandboxed, see deltadeck.git) and maps
work tree paths to root-relative ones through the PathGuard."""

from __future__ import annotations

import os
import threading
from http import HTTPStatus

from ..fs.guard import PathGuard
from ..fs.relpath import PathError, check_rel
from .blame import BlameMixin
from .blob import BlobMixin
from .constants import (
    ATTR_SOURCE_VERSION,
    CONCURRENCY,
    CONFIG_OUTPUT_MAX,
    EMPTY_TREE,
    FILTER_KEY,
    GIT_TIMEOUT,
    NO_LAZY_FETCH_VERSION,
    OID,
    OUTPUT_MAX,
    PROTOCOL_KEY,
    REMOTE_KEY,
    SAFE_CONFIG,
)
from .exe import base_env, version_of
from .process import GitError, config_env, first_line, run_git
from .status import Entry, StatusMixin


class GitRepo(StatusMixin, BlobMixin, BlameMixin):
    def __init__(self, exe: str, toplevel: str, prefix: str, guard: PathGuard, object_format: str = "sha1"):
        self.exe = exe
        self.toplevel = toplevel  # canonical work tree
        self.prefix = prefix  # the root inside the work tree: "" or "sub/dir/"
        self.guard = guard
        self.version = version_of(exe)
        self.env = base_env(exe)
        if self.version >= ATTR_SOURCE_VERSION and object_format in EMPTY_TREE:
            # .gitattributes in the work tree (untrusted, and it may change between two calls)
            # can then not assign filter= or diff= drivers; .git/info/attributes still applies.
            self.env["GIT_ATTR_SOURCE"] = EMPTY_TREE[object_format]
        self._sem = threading.BoundedSemaphore(CONCURRENCY)
        self._status_lock = threading.Lock()
        self._status_cache: tuple[float, dict] | None = None
        self._raw_lock = threading.Lock()
        self._raw_cache: tuple[float, list[Entry]] | None = None

    # -- low level ------------------------------------------------------------------------------

    def _env(self, extra: list[tuple[str, str]]) -> dict[str, str]:
        return config_env(self.env, list(SAFE_CONFIG) + extra)

    def _call(self, args: list[str], env: dict[str, str], *, timeout: float, limit: int) -> tuple[int, bytes, bytes]:
        if not self._sem.acquire(timeout=timeout):
            raise GitError(503, "git is busy, try again")
        try:
            return run_git(self.exe, ["--no-pager", *args], cwd=self.toplevel, env=env, timeout=timeout, limit=limit)
        finally:
            self._sem.release()

    def _repo_overrides(self) -> list[tuple[str, str]]:
        """Overrides for what the repository's config (and the files it includes) defines: every
        filter driver blanked, every protocol.<name>.allow set to never, every remote's promisor
        flag off and upload-pack command replaced. Listing config runs no program.
        Git older than NO_LAZY_FETCH_VERSION ignores GIT_NO_LAZY_FETCH, so a partial clone is
        refused there (GitError 503) rather than relying on the transport settings alone."""
        rc, out, err = self._call(["config", "--list", "-z", "--name-only"], self._env([]),
                                  timeout=GIT_TIMEOUT, limit=CONFIG_OUTPUT_MAX)
        if rc != 0:
            raise GitError(502, f"git config failed: {first_line(err)}")
        drivers, protocols, remotes, partial = set(), set(), set(), False
        for raw in out.split(b"\0"):
            key = os.fsdecode(raw)
            if m := FILTER_KEY.match(key):
                drivers.add(m.group(1))
            elif m := PROTOCOL_KEY.match(key):
                protocols.add(m.group(1))
            elif m := REMOTE_KEY.match(key):
                remotes.add(m.group(1))
                partial = partial or m.group(2) == "promisor"
            elif key.lower() == "extensions.partialclone":
                partial = True
        if partial and self.version < NO_LAZY_FETCH_VERSION:
            raise GitError(503, "this is a partial clone; git {}.{} or newer is needed for it".format(*NO_LAZY_FETCH_VERSION))
        over = []
        for d in sorted(drivers):
            over += [(f"filter.{d}.clean", ""), (f"filter.{d}.smudge", ""), (f"filter.{d}.process", ""),
                     (f"filter.{d}.required", "false")]
        over += [(f"protocol.{p}.allow", "never") for p in sorted(protocols)]
        for r in sorted(remotes):
            over += [(f"remote.{r}.promisor", "false"), (f"remote.{r}.uploadpack", "false")]
        return over

    def run(self, args: list[str], *, timeout: float = GIT_TIMEOUT, limit: int = OUTPUT_MAX,
            ok: tuple[int, ...] = (0,)) -> bytes:
        env = self._env(self._repo_overrides())
        rc, out, err = self._call(args, env, timeout=timeout, limit=limit)
        if rc not in ok:
            raise GitError(502, f"git {args[0]} failed: {first_line(err)}")
        return out

    def git_path(self, rel: str) -> str:
        return self.prefix + rel

    def head(self) -> str | None:
        out = self.run(["rev-parse", "-q", "--verify", "HEAD^{commit}"], ok=(0, 1, 128))
        oid = out.decode("ascii", "replace").strip()
        return oid if OID.match(oid) else None

    def branch(self) -> str | None:
        out = self.run(["symbolic-ref", "-q", "--short", "HEAD"], ok=(0, 1, 128))
        name = os.fsdecode(out).strip()
        return name or None

    # -- path rules -----------------------------------------------------------------------------

    def _rel_of_git(self, git_path: str) -> str | None:
        """Root-relative path of a work tree path, or None if outside the root or not allowed."""
        if not git_path.startswith(self.prefix) or git_path.endswith("/"):
            return None
        rel = check_rel(git_path[len(self.prefix):], self.guard.rel_hidden)
        if rel is None:
            return None
        if self.guard.excluded and self.guard.is_excluded(os.path.join(self.guard.root, *rel.split("/"))):
            return None
        return rel

    def _visible(self, rel: str) -> tuple[str, os.stat_result] | None | bool:
        """On disk and visible: (canonical rel, stat); missing: None; hidden or refused: False."""
        try:
            r, st = self.guard.resolve_file(rel)
        except PathError as e:
            return None if e.status == HTTPStatus.NOT_FOUND else False
        return r.rel, st

    def _resolve(self, path: str | None, *, allow_missing: bool) -> tuple[str, os.stat_result | None]:
        """(root-relative path, stat or None if missing). PathError for refused paths."""
        try:
            r, st = self.guard.resolve_file(path)
            return r.rel, st
        except PathError as e:
            if e.status != HTTPStatus.NOT_FOUND or not allow_missing:
                raise
        # Deleted since HEAD: only the lexical rules can be checked (as for the seen history).
        rel = check_rel(path, self.guard.rel_hidden)
        if rel is None or self._rel_of_git(self.git_path(rel)) is None:
            raise PathError(403, "path is not allowed")
        return rel, None

    def _real_rel(self, rel: str) -> str:
        """The path git knows the file by: an in-root symlink is compared by its target."""
        r = self.guard.resolve(rel)
        real_rel = self.guard.rel_of(r.real)
        return real_rel if self.guard.inside(r.real) else rel
