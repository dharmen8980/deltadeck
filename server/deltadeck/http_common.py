"""Shim (removed in S6): the HTTP helpers moved to deltadeck.api (paths, security, responses)."""
from .api.constants import ALLOWED_HOSTS
from .api.paths import (
    HIDING_PREFIX,
    ROOTS_PREFIX,
    SEEN_PREFIX,
    is_gated_path,
    is_hiding_path,
    is_roots_path,
    is_seen_path,
)
from .api.responses import send_json
from .api.security import forwarded_hosts_ok, host_only, same_site_request

__all__ = ["ALLOWED_HOSTS", "HIDING_PREFIX", "ROOTS_PREFIX", "SEEN_PREFIX", "forwarded_hosts_ok", "host_only",
           "is_gated_path", "is_hiding_path", "is_roots_path", "is_seen_path", "same_site_request", "send_json"]
