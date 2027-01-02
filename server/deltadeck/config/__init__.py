"""Runtime settings: CLI flags > environment variables > defaults; the remembered root (state.json).

defaults (built-in values), locations (UI and data dir: wheel vs checkout), env (DELTADECK_ variables),
settings (Settings, ConfigError), cli_args (the parser, settings_from_args), state (state.json).
The server imports the submodules; this barrel keeps the names the tests import."""

from .cli_args import settings_from_args
from .defaults import DEFAULT_DENY_EXCEPT, DEFAULT_IGNORE
from .locations import DEFAULT_DATA_DIR, DEFAULT_UI_DIR, default_data_dir, find_ui_dir
from .settings import ConfigError, Settings
from .state import load_state, save_state

__all__ = ["DEFAULT_DATA_DIR", "DEFAULT_DENY_EXCEPT", "DEFAULT_IGNORE", "DEFAULT_UI_DIR", "ConfigError", "Settings",
           "default_data_dir", "find_ui_dir", "load_state", "save_state", "settings_from_args"]
