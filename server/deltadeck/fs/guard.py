"""PathGuard, the single gate every endpoint uses: the deny, ignore and always-hidden name rules,
the per-folder hiding rules and the in-root data dir. Verdicts and resolving are its mixins."""

from __future__ import annotations

import contextlib
import fnmatch
import os
import re
import threading
from collections.abc import Container, Mapping

from ..config.defaults import DEFAULT_DENY_EXCEPT, ENV_DENY
from ..config.settings import Settings
from ..hiding.rules import EMPTY_RULES, UserRules
from .guard_verdicts import GuardVerdicts
from .pathnames import ancestors, canonical_path, fold, fold_rel, path_within
from .resolve import GuardResolve
from .verdict import ALWAYS_HIDDEN, Rules


class PathGuard(GuardVerdicts, GuardResolve):
    def __init__(self, settings: Settings):
        self.root = settings.root
        self.deny = settings.deny
        self.deny_except: tuple[str, ...] = tuple(getattr(settings, "deny_except", DEFAULT_DENY_EXCEPT))
        # the built-in deny patterns (their exceptions, the .env templates, apply) and the rest
        self._deny_lifted, self._deny_strict = settings.deny_split()
        self.ignore: tuple[str, ...] = tuple(settings.ignore)  # built-in + --ignore, folded
        self.extra: tuple[str, ...] = tuple(getattr(settings, "ignore_extra", ()))  # --ignore
        self._extra_set = frozenset(self.extra)
        always = {fold(p) for p in ALWAYS_HIDDEN}
        self.builtin: tuple[str, ...] = tuple(dict.fromkeys(
            p for p in self.ignore if p not in self._extra_set and p not in always))
        # The recovery store (history/trash) is never browsable. Editing refuses to start when it
        # overlaps the root; in read-only mode an in-root data dir is simply hidden. The check is
        # by identity and by folded spelling, so 'ROOT/.data' or an NFD variant cannot slip by.
        dd = getattr(settings, "data_dir", None)
        self.excluded: tuple[str, ...] = ()
        self._excluded_fold: tuple[str, ...] = ()
        if dd and path_within(dd, self.root):
            cdd = canonical_path(dd)
            self.excluded = (cdd,)
            self._excluded_fold = (fold(cdd),)
        self._listings = threading.local()  # see cached_listings
        # every deny and ignore pattern as one regex: the tree walker tests each name once
        # (same result as is_hidden: fnmatchcase is re.match of fnmatch.translate; the deny
        # exceptions are a lookahead in front of the built-in deny patterns)
        def alt(ps) -> str:
            return "|".join(f"(?:{fnmatch.translate(p)})" for p in ps)

        lifted = self._deny_lifted
        parts = [alt(list(self._deny_strict) + list(self.ignore) + list(ALWAYS_HIDDEN))]
        if lifted:
            parts.append(f"(?!{alt(self.deny_except)})(?:{alt(lifted)})")
        rx = "|".join(p for p in parts if p)
        self._hidden_rx = re.compile(rx) if rx else None
        self._rules = Rules(EMPTY_RULES, {}, {}, frozenset(), frozenset(), frozenset(), True)

    @property
    def rules(self) -> Rules:
        return self._rules

    @property
    def user_rules(self) -> UserRules:
        return self._rules.user

    @property
    def tracked_keep(self) -> frozenset[str]:
        return self._rules.tracked

    @staticmethod
    def make_rules(user: UserRules, show: Mapping[str, str], hide: Mapping[str, str],
                   show_keep: Container[str] | None = None, tracked: frozenset[str] = frozenset(),
                   choice_dirs: Container[str] | None = None, dot: bool = True) -> Rules:
        """A rule set (show and hide keyed by fold_rel). show_keep and choice_dirs are derived
        unless given (Hiding.update, hiding/update.py, passes live containers while it computes a change)."""
        if show_keep is None:
            show_keep = frozenset(a for k in show for a in ancestors(k))
        if choice_dirs is None:
            choice_dirs = frozenset(k.rpartition("/")[0] for k in (*show, *hide))
        return Rules(user, show, hide, show_keep, tracked, choice_dirs, dot)

    def set_rules(self, user: UserRules | None = None, show=(), hide=(), dot: bool = True) -> None:
        """A folder's hiding settings (hiding.Hiding): the user's patterns, the per-path show and
        hide choices (spellings; a path in both counts as hidden) and hide_dot."""
        hide_d = {fold_rel(p): p for p in hide}
        show_d = {k: p for p in show if (k := fold_rel(p)) not in hide_d}
        self._rules = self.make_rules(user if user is not None else EMPTY_RULES, show_d, hide_d,
                                      tracked=self._rules.tracked, dot=dot)

    def set_keep(self, tracked) -> None:
        """hiding.tracked.tracked_keep: the folded paths built-in entries never hide (git tracks them or
        something below them)."""
        r = self._rules
        self._rules = Rules(r.user, r.show, r.hide, r.show_keep, frozenset(tracked), r.choice_dirs, r.dot)

    @contextlib.contextmanager
    def cached_listings(self):
        """Within the block (this thread only), disk_names lists each directory once. For batches
        such as git status, which resolve thousands of paths that share directories."""
        prev = getattr(self._listings, "dirs", None)
        if prev is None:
            self._listings.dirs = {}
        try:
            yield
        finally:
            self._listings.dirs = prev

    def _listdir(self, path: str) -> list[str]:
        cache = getattr(self._listings, "dirs", None)
        if cache is None:
            return os.listdir(path)
        entries = cache.get(path)
        if entries is None:
            entries = cache[path] = os.listdir(path)
        return entries

    @staticmethod
    def _is_within(child: str, parent: str) -> bool:
        try:
            return os.path.commonpath([child, parent]) == parent
        except ValueError:
            return False

    def _excluded_one(self, p: str) -> bool:
        if any(self._is_within(p, x) for x in self.excluded):
            return True
        fp = fold(p)
        if any(self._is_within(fp, x) for x in self._excluded_fold):
            return True
        # identity: the data dir (if it exists) is p or one of p's ancestors inside the root
        for x in self.excluded:
            try:
                xst = os.stat(x)
            except OSError:
                continue
            cur = p
            while self._is_within(cur, self.root) and cur != self.root:
                try:
                    if os.path.samestat(os.lstat(cur), xst):
                        return True
                except OSError:
                    pass
                cur = os.path.dirname(cur)
        return False

    def is_excluded(self, abs_path: str) -> bool:
        if not self.excluded:
            return False
        return self._excluded_one(abs_path) or self._excluded_one(os.path.realpath(abs_path))

    # --- name rules -------------------------------------------------------
    def _match(self, name: str, patterns: tuple[str, ...]) -> bool:
        low = fold(name)
        return any(fnmatch.fnmatchcase(low, p) for p in patterns)

    def is_denied(self, name: str) -> bool:
        """A deny pattern matches; the built-in ones not for their exceptions (.env.example)."""
        low = fold(name)
        if any(fnmatch.fnmatchcase(low, p) for p in self.deny if p not in self._deny_lifted):
            return True
        return (any(fnmatch.fnmatchcase(low, p) for p in self._deny_lifted)
                and not any(fnmatch.fnmatchcase(low, p) for p in self.deny_except))

    def is_editable_secret(self, name: str) -> bool:
        """A denied name that may still be edited after reveal: one of the built-in .env patterns
        (ENV_DENY) and no other deny pattern (*.pem, *.key, any --deny one, also .env itself)."""
        low = fold(name)
        lifted = self._deny_lifted
        env = tuple(p for p in ENV_DENY if p in lifted)
        if not any(fnmatch.fnmatchcase(low, p) for p in env):
            return False
        if any(fnmatch.fnmatchcase(low, p) for p in self.deny_except):
            return False  # a template: not denied at all
        return not any(fnmatch.fnmatchcase(low, p) for p in self.deny if p not in env)

    def is_ignored(self, name: str) -> bool:
        """The name is on the ignore list (it may still be shown: a tracked file, a show choice)."""
        return self._match(name, self.ignore)

    def ignore_rule(self, name: str) -> str | None:
        """The ignore entry that matches name: an --ignore pattern first (never lifted for tracked
        files), else the first built-in one."""
        low = fold(name)
        for pats in (self.extra, self.ignore):
            hit = next((p for p in pats if fnmatch.fnmatchcase(low, p)), None)
            if hit is not None:
                return hit
        return None

    def is_extra(self, rule: str | None) -> bool:
        """rule is an --ignore pattern (not a built-in entry)."""
        return rule in self._extra_set

    def user_rule(self, rel: str) -> str | None:
        """The user pattern hiding rel or one of its ancestors."""
        return self._rules.user.covers(rel)

    def is_hidden(self, name: str) -> bool:
        """Denied or on the ignore list, by name alone (paths are judged by verdict)."""
        return self.is_denied(name) or self.is_ignored(name)

    def is_always_hidden(self, name: str) -> bool:
        return self._match(name, ALWAYS_HIDDEN)

    def is_hidden_fast(self, name: str) -> bool:
        """is_hidden with one regex match (for the walker, which tests every name in the tree)."""
        rx = self._hidden_rx
        return rx is not None and rx.match(fold(name)) is not None

    def name_reason(self, name: str) -> str | None:
        """What a name alone says: "always" (.git, .deltadeck-tmp-*), "deny", "ignore" or None.
        The walker's fast path; whether the path is hidden is classify's call."""
        if not self.is_hidden_fast(name):
            return None
        if self.is_always_hidden(name):
            return "always"
        return "deny" if self.is_denied(name) else "ignore" if self.is_ignored(name) else None

    def inside(self, real: str) -> bool:
        try:
            return os.path.commonpath([self.root, real]) == self.root
        except ValueError:
            return False

    def rel_of(self, abs_path: str) -> str:
        rel = os.path.relpath(abs_path, self.root)
        return "" if rel == "." else rel.replace(os.sep, "/")
