"""HTTP routes for the read-only git views (deltadeck.git): /api/git/status, /file, /blame."""

from __future__ import annotations

from fastapi import FastAPI, Query, Request
from fastapi.responses import JSONResponse

from ..api.deps import require_same_site
from ..api.headers import NO_STORE
from ..api.paths import API_GIT_BLAME, API_GIT_FILE, API_GIT_STATUS
from ..api.responses import detail
from ..api.routing import read_route
from ..core.errors import HttpError
from ..fs.relpath import PathError
from .constants import BLAME_CHUNK, BLAME_MAX_CHUNK
from .process import GitError


def register_git_routes(app: FastAPI, repo_of) -> None:
    """GET /api/git/status, /api/git/file, /api/git/blame on the per-root app. `repo_of()` -> the
    GitRepo or None (git off for this folder). Cross-site requests are refused (each call starts
    git processes), as for /api/pdf. Those two refusals go through the app's HttpError handler
    (no Cache-Control); git's own answers and errors are no-store."""

    def repo_for(request: Request):
        require_same_site(request, "cross-site git requests are refused")
        repo = repo_of()
        if repo is None:
            raise HttpError(404, "git is not enabled for this folder")
        return repo

    def answer(fn):
        try:
            return JSONResponse(fn(), headers=NO_STORE)
        except (PathError, GitError) as e:
            return detail(e.status, e.detail, headers=NO_STORE)

    @read_route(app, API_GIT_STATUS)
    def git_status(request: Request):
        return answer(repo_for(request).status)

    @read_route(app, API_GIT_FILE)
    def git_file(request: Request, path: str | None = None):
        repo = repo_for(request)
        return answer(lambda: repo.file(path))

    @read_route(app, API_GIT_BLAME)
    def git_blame(request: Request, path: str | None = None, start: int = Query(1, ge=1),
                  count: int = Query(BLAME_CHUNK, ge=1, le=BLAME_MAX_CHUNK)):
        repo = repo_for(request)
        return answer(lambda: repo.blame(path, start, count))
