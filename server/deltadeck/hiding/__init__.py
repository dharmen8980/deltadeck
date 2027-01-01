"""Per-folder hidden files: the user's hide patterns (rules), per-path show and hide choices and the
hide_dot / hide_git switches, saved in <data dir>/roots/<key>/hiding.json (prefs), installed into the
folder's PathGuard and GitIgnored and settled into the live tree (service, with tracked, update,
settle and items); what git ignores (gitignored), listings inside hidden items (listing) and the
/api/hiding* routes (routes, not re-exported here: the domain does not import the HTTP layer).

User rules only hide: files they hide stay readable and editable, like dotfiles and git-ignored
ones. A built-in entry never hides a file git tracks (tracked_keep).

No module here imports fs.guard at run time (fs/guard.py imports rules.UserRules and EMPTY_RULES),
so this package and fs.guard import in either order."""

from ..core.layout import HIDING_FILE  # noqa: F401
from .gitignored import GitIgnored, HiddenEntry  # noqa: F401
from .limits import MAX_CHOICES, MAX_PATHS, MAX_RULES, SCOPED_MAX  # noqa: F401
from .listing import list_hidden_dir  # noqa: F401
from .prefs import HidingPrefs, load_prefs, prefs_path, save_prefs  # noqa: F401
from .rules import RuleError, UserRules, escape_path, parse_rule  # noqa: F401
from .service import Hiding  # noqa: F401
