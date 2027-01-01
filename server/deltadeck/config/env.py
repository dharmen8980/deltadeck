"""Environment variables: the DELTADECK_ prefix (with the former name as a fallback) and their parsing."""

from __future__ import annotations


def split_env(value: str | None) -> list[str]:
    """A comma-separated list (DELTADECK_DENY, DELTADECK_IGNORE, --upload-ext)."""
    return [p.strip() for p in (value or "").split(",") if p.strip()]


def truthy(v: object) -> bool:
    """An env var or form field that says yes ("1", "true", "yes", "on"); anything else, None
    or a non-string (an uploaded file) is False."""
    return isinstance(v, str) and v.strip().lower() in ("1", "true", "yes", "on")


ENV_PREFIX = "DELTADECK_"
LEGACY_ENV_PREFIX = "DOCS_VIEWER_"  # the app's former name, still read as a fallback


def env_var(env, name: str) -> str | None:
    """DELTADECK_<name>, else the former DOCS_VIEWER_<name> (the new name wins when both are set)."""
    v = env.get(ENV_PREFIX + name)
    return v if v is not None else env.get(LEGACY_ENV_PREFIX + name)


def float_env(env, name: str) -> float | None:
    v = (env_var(env, name) or "").strip()
    return float(v) if v else None
