"""The built web UI: /print and the static export at /, or a 503 hint when it is not built."""

from __future__ import annotations

import logging
import os

from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from .headers import NO_CACHE
from .responses import detail
from .routing import read_route

log = logging.getLogger("deltadeck")


def mount_ui(app: FastAPI, ui_dir: str) -> None:
    """/print + the static export at /, or a 503 hint on / when the UI is not built."""
    if os.path.isdir(ui_dir):
        # The static export writes /print as print.html; StaticFiles does not add ".html".
        @read_route(app, "/print")
        def ui_print():
            f = os.path.join(ui_dir, "print.html")
            if not os.path.isfile(f):
                return detail(404, "print page not built; run 'npm run build'")
            return FileResponse(f, media_type="text/html", headers=NO_CACHE)

        app.mount("/", StaticFiles(directory=ui_dir, html=True), name="ui")
    else:
        msg = (f"UI build not found at {ui_dir}. Run 'npm run build' in the web/ "
               "directory; the API is still available under /api.")
        log.warning(msg)

        @read_route(app, "/")
        def ui_missing():
            return detail(503, msg)
