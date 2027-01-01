"""Built-in defaults for the settings (CLI flags > environment variables > these)."""

from __future__ import annotations

from ..core.layout import TMP_GLOBS
from ..core.units import MB

HOST = "127.0.0.1"  # hardcoded on purpose: never configurable
DEFAULT_PORT = 8765
# Protected (deny-list) names: .env files and private keys, which hold credentials. Never searched or tracked;
# opened read-only on request (an existing .env file can then be edited: ENV_DENY).
DEFAULT_DENY = (".env", ".env.*", "*.pem", "*.key")
# The built-in .env patterns: an existing file they match can be edited after reveal (no history kept). Keys
# and --deny patterns stay read-only.
ENV_DENY = (".env", ".env.*")
# Templates meant to be read and committed (.env.example, .env.local.sample, ...): the built-in deny
# patterns above do not cover them (a --deny pattern does). Gone with --no-default-deny.
DEFAULT_DENY_EXCEPT = (".env*.example", ".env*.sample", ".env*.template")
# Built-in ignore list, kept basic: git's own folder, macOS litter, dependency folders, Python caches
# and the editor's temporary files (.ldv-tmp-*: under the app's former name; leftovers stay hidden).
# Hide anything else yourself: right-click Hide, a pattern in the Hidden files dialog, or --ignore.
# An entry never hides a file git tracks: the folders on the path to a tracked file stay visible and
# only the untracked files around it are hidden (hiding.tracked.tracked_keep). Any item can be shown per path
# in the Hidden files dialog. Other names starting with "." are hidden as dotfiles (hide_dot, hiding/prefs.py),
# also when tracked; the dotted entries here keep the ignore list's reason (read-only when opened).
DEFAULT_IGNORE = (".git", ".DS_Store", "node_modules", "__pycache__", ".venv", "venv", *TMP_GLOBS)
DEFAULT_SEARCH_MAX_MB = 2.0
DEFAULT_SEARCH_MAX_FILES = 100_000  # files content-indexed in all (deltadeck.search)
DEFAULT_SEARCH_MAX_TOTAL_MB = 2048.0  # their sizes added up

# editing (tier 3, on unless --read-only)
DEFAULT_HISTORY_KEEP = 50
DEFAULT_UPLOAD_MAX_MB = 25.0
DEFAULT_UPLOAD_EXT = ("png", "jpg", "jpeg", "gif", "webp", "svg", "pdf", "md", "mmd", "txt", "csv",
                      "json", "yaml", "yml", "py", "sh", "log")
EDIT_MAX_BYTES = 2 * MB  # text saves
RECENT_MAX = 10
