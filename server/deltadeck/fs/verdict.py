"""What one path is after the hiding rules (Verdict), and the rule set PathGuard judges it by."""

from __future__ import annotations

from collections.abc import Container, Mapping
from dataclasses import dataclass
from typing import TYPE_CHECKING

from ..core.layout import TMP_GLOBS

if TYPE_CHECKING:
    from ..hiding.rules import UserRules

# never listed nor served in any mode (also when a user's ignore list lacks them); .ldv-tmp-*:
# leftover temporary files from the app's former name
ALWAYS_HIDDEN = (".git", *TMP_GLOBS)


@dataclass(frozen=True)
class Verdict:
    """What one path is, after hiding.Hiding's rules (PathGuard.classify): "never" (.git, temp
    files, the data dir: never listed nor shown), "visible", "partial" (a folder or file a default
    hides, kept visible because git tracks something in it or a shown path lies below it; its
    children inherit (reason, rule)) or "hidden". reason: "deny" | "ignore" | "user" | "dot" | "git";
    rule: the ignore entry or user pattern; choice: the per-path "show" or "hide" choice applied."""
    kind: str
    reason: str | None = None
    rule: str | None = None
    choice: str | None = None


NEVER = Verdict("never")
VISIBLE = Verdict("visible")
SHOWN = Verdict("visible", choice="show")
DENIED = Verdict("hidden", "deny")
HIDE_CHOICE = Verdict("hidden", "user", None, "hide")
STOP = ("never", "hidden")  # verdict kinds that hide everything below


@dataclass(frozen=True)
class Rules:
    """The per-folder rules in effect; PathGuard swaps the whole object (one assignment), so
    concurrent readers always see one consistent set. Keys are fold_rel paths."""
    user: UserRules
    show: Mapping[str, str]  # "show" choices: folded path -> spelling
    hide: Mapping[str, str]  # "hide" choices
    show_keep: Container[str]  # ancestors of every show choice: lifts ignore-list, dot and git defaults
    tracked: frozenset[str]  # hiding.tracked.tracked_keep: lifts built-in ignore entries only
    choice_dirs: Container[str]  # the parent of every choice ("" = the root): the walker's fast path
    dot: bool = True  # hide_dot: names starting with "." are hidden
