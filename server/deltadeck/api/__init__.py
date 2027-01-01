"""The HTTP layer shared by a root's app (app.py), the outer RootSwitcher (roots.py) and the route
modules: route paths, header names, messages, limits, JSON replies, the auth gates, the multipart
parser and the security middleware. Imports nothing from the viewer's features (no import cycle)."""
