"""The HTTP layer: a root's app (app: create_app over services, lifespan, core_routes, file_routes,
events and ui), the pieces shared with the outer RootSwitcher (deltadeck.roots) and the feature route
modules: route paths, header names, messages, limits, JSON replies, the auth gates, the multipart
parser, the security middleware and the /api/config body. Only app, services, lifespan and the
route modules import the viewer's features."""
