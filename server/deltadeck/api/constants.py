"""HTTP constants: the loopback host allowlist, method sets, the dev UI port, upload counts and the
Content-Security-Policy values with the security headers added to every response."""

from __future__ import annotations

ALLOWED_HOSTS = ["127.0.0.1", "localhost"]
DEV_UI_PORT = 3000  # `next dev` (its /api proxy forwards the browser's Origin)

READ_METHODS = ("GET", "HEAD")  # the only methods outside the gated areas
EDIT_METHODS = ("GET", "HEAD", "POST", "PUT", "DELETE")  # below /api/edit (EditGate)
MUTATING_METHODS = ("POST", "PUT", "DELETE")  # edit requests that must send a body of the right type
ROOT_GATE_METHODS = ("GET", "HEAD", "POST")  # below /api/roots, /api/seen, /api/hiding (RootGate)

# FastAPI's telemetry hooks, all off (new_app)
NO_TELEMETRY = {"tracing": False, "metrics": False, "logs": False, "operation_spans": False, "auto_configure": False}

MAX_UPLOAD_FILES = 20  # files per /api/edit/upload request (also in /api/config)
MAX_UPLOAD_FIELDS = 20  # non-file form fields per upload request

CSP = ("default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; "
       "img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; frame-src 'self'; "
       "object-src 'none'; base-uri 'none'; form-action 'none'")
SVG_CSP = "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:"  # /api/raw of an .svg
PDF_CSP = "default-src 'none'; object-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"

# added by SecurityMiddleware to every response that does not set its own (this order)
SECURITY_HEADERS = (
    (b"content-security-policy", CSP.encode()),
    (b"referrer-policy", b"no-referrer"),
    (b"x-content-type-options", b"nosniff"),
)
