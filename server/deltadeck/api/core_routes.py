"""A root's app routes that read its services directly: /api/config, the tree, one hidden folder's
children, search and identifier completion."""

from __future__ import annotations

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from ..fs.names import NAME_MAX
from ..hiding import list_hidden_dir
from ..search import MAX_COMPLETE, MAX_FILES
from .config_payload import config_payload
from .headers import NO_STORE
from .paths import API_COMPLETE, API_CONFIG, API_HIDDEN, API_SEARCH, API_TREE
from .responses import detail
from .routing import read_route
from .security import same_site_request
from .services import Services


def register_config_routes(app: FastAPI, svc: Services) -> None:
    """/api/config, the tree and the hidden folders."""
    settings, store, editor = svc.settings, svc.store, svc.editor

    @read_route(app, API_CONFIG)
    def api_config(request: Request):
        out = config_payload(settings, root_present=True, editor=editor, git_enabled=svc.git.repo() is not None,
                             repo_prefix=svc.repo_prefix, hiding=svc.hiding)
        if editor is not None and same_site_request(request):
            out["edit_token"] = editor.token
        if app.state.config_extra is not None:
            out.update(app.state.config_extra(request))
        return JSONResponse(out, headers=NO_STORE)

    @read_route(app, API_TREE)
    def api_tree():
        return store.snapshot(denied=settings.allow_reveal)

    @read_route(app, API_HIDDEN)
    def api_hidden(path: str | None = None):
        """The children of one hidden folder, listed when it is expanded (Hidden files)."""
        return list_hidden_dir(store, svc.guard, path, include_denied=settings.allow_reveal)


def register_search_routes(app: FastAPI, svc: Services) -> None:
    index = svc.index

    @read_route(app, API_SEARCH)
    def api_search(q: str = "", folder: str = "", types: str = "", limit: int = MAX_FILES):
        return index.search(q, folder=folder, types=types, limit=limit)

    @read_route(app, API_COMPLETE)
    def api_complete(prefix: str = "", path: str = "", limit: int = MAX_COMPLETE):
        """Project-wide identifiers for editor completion, from the search index:
        {"names": [{name, def, files}], "capped": bool}."""
        if not 1 <= len(prefix) <= NAME_MAX:
            return detail(400, f"prefix must be 1 to {NAME_MAX} characters")
        if not 1 <= limit <= MAX_COMPLETE:
            return detail(400, f"limit must be 1 to {MAX_COMPLETE}")
        return index.complete(prefix, path=path, limit=limit)
