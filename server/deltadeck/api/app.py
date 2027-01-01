"""FastAPI application factory of one root (the RootSwitcher serves the no-folder mode): services
(api.services), lifespan (api.lifespan), routes, the UI and the middleware stack."""

from __future__ import annotations

from fastapi import FastAPI
from starlette.middleware.trustedhost import TrustedHostMiddleware

from ..config.settings import Settings
from ..edit.routes import register_edit_routes
from ..git.routes import register_git_routes
from .activity import ActivityMiddleware
from .constants import ALLOWED_HOSTS
from .core_routes import register_config_routes, register_search_routes
from .events import register_event_routes
from .file_routes import register_file_routes
from .gates import EditGate
from .lifespan import make_lifespan
from .limits import EDIT_JSON_HEADROOM, json_budget, upload_budget
from .messages import NOT_FOUND
from .paths import API_REST
from .responses import detail, register_error_handler
from .routing import new_app, read_route
from .security import SecurityMiddleware, loopback_origins
from .services import build_services
from .ui import mount_ui


def create_app(settings: Settings) -> FastAPI:
    if settings.root is None:
        raise ValueError("create_app needs a root (RootSwitcher serves the no-folder mode)")
    settings.validate()  # ConfigError: data dir overlaps the root while editing is enabled
    svc = build_services(settings)
    store, editor = svc.store, svc.editor

    app = new_app(lifespan=make_lifespan(svc))
    register_error_handler(app)  # PathError, DocxError, PdfError, ...: {"detail"} with their status
    app.state.settings = settings
    app.state.store = store
    app.state.index = svc.index
    app.state.pdf = svc.pdf
    app.state.editor = editor
    app.state.closing = svc.closing
    app.state.git = svc.git
    app.state.reconciler = svc.reconciler
    app.state.hiding = svc.hiding
    app.state.on_change = svc.feed.on_change
    app.state.index_flush = svc.feed.flush
    app.state.config_extra = None  # RootSwitcher: request -> {"root_switch_enabled", "root_token"?}

    register_config_routes(app, svc)
    register_file_routes(app, settings, svc.guard, svc.pdf, svc.repo_prefix, store)
    register_search_routes(app, svc)
    register_event_routes(app, store, svc.closing)
    if editor is not None:
        register_edit_routes(app, editor, svc.feed.on_change)
    register_git_routes(app, svc.git.repo)

    @read_route(app, API_REST)
    def api_not_found(rest: str):
        return detail(404, NOT_FOUND)

    mount_ui(app, settings.ui_dir)

    app.add_middleware(EditGate, token=editor.token if editor else None, origins=loopback_origins(settings.port),
                       json_max=json_budget(settings.edit_max_bytes, EDIT_JSON_HEADROOM),
                       upload_max=upload_budget(settings.upload_max_bytes))
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=ALLOWED_HOSTS)
    app.add_middleware(ActivityMiddleware, reconciler=svc.reconciler)
    app.add_middleware(SecurityMiddleware)  # outermost: also covers TrustedHost rejections
    return app
