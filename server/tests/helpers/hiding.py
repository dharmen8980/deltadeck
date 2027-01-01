"""Saved hidden-file settings written as the UI would leave them."""

from deltadeck.config import Settings


def write_hiding(root, data_dir, *, hide_git=False, rules=(), show=(), hide=(), hide_dot=True):
    """The folder's saved hidden-file settings (<data dir>/roots/<key>/hiding.json, v2), as the UI
    would leave them; read by the next create_app."""
    from deltadeck.hiding import HidingPrefs, save_prefs

    s = Settings.make(str(root), data_dir=str(data_dir))
    save_prefs(s, HidingPrefs(hide_git, tuple(rules), tuple(show), tuple(hide), hide_dot))


def write_hiding_v1(root, data_dir, *, hide_git=False, rules=(), builtin_off=(), builtin_on=()):
    """A v1 hiding.json (before per-path choices: exact paths were escaped anchored rules)."""
    from deltadeck.core.atomic import write_json_atomic
    from deltadeck.hiding import prefs_path

    s = Settings.make(str(root), data_dir=str(data_dir))
    write_json_atomic(prefs_path(s), {"version": 1, "root": s.root, "hide_git": hide_git, "rules": list(rules),
                                      "builtin_off": list(builtin_off), "builtin_on": list(builtin_on)},
                      private=True)
    return prefs_path(s)
