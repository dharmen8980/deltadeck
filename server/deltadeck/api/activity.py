"""ActivityMiddleware: requests keep a root's background rescans running (the reconciler pauses
while nobody uses the viewer)."""

from __future__ import annotations

from .paths import API_EVENTS


class ActivityMiddleware:
    """Pure ASGI: each HTTP request (other than the live-update stream, which counts while it is
    open) tells the reconciler someone is using the viewer. `reconciler`: anything with touch()."""

    def __init__(self, app, *, reconciler):
        self.app = app
        self.reconciler = reconciler

    async def __call__(self, scope, receive, send):
        if scope["type"] == "http" and scope["path"] != API_EVENTS:
            self.reconciler.touch()
        await self.app(scope, receive, send)
