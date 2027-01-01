"""Runtime folder switching: an outer ASGI app (RootSwitcher) that owns the per-root inner app.

A browser request can never name an arbitrary path: new folders only enter through the native
folder dialog (a human at this machine) or --root / DELTADECK_ROOT; /api/roots/switch only
accepts a folder that is already in the recent list.

constants (dialog and body limits), picker (osascript / zenity), inner (one root's app and its
lifespan), switcher (RootSwitcher), control_routes (its own app), models (request bodies).
The server imports the submodules; this barrel keeps the names the tests import."""

from .picker import PickerError
from .switcher import RootSwitcher

__all__ = ["PickerError", "RootSwitcher"]
