"""Hiding.items (HidingItems): the rows of the Hidden files dialog (/api/hiding/items)."""

from __future__ import annotations

from ..fs.pathnames import fold_rel
from .gitignored import item_json
from .limits import ITEMS_MAX
from .rules import is_dot_path

_GROUPS = {"ignore": "builtin", "dot": "dot", "git": "git", "user": "user", "deny": "deny"}
_GROUP_ORDER = {"builtin": 0, "dot": 1, "git": 2, "user": 3, "deny": 4}


def _row(path: str, is_dir: bool, group: str, visible: bool, rule=None, extra=False, choice=None) -> dict:
    head = {"path": path, "name": path.rpartition("/")[2], "dir": is_dir, "group": group, "visible": visible}
    return item_json(head, rule, extra, choice)


def _dot_tops(paths) -> set[str]:
    """For each dot path, its topmost component that starts with "." (with the folders above it)."""
    tops: set[str] = set()
    for p in paths:
        if is_dot_path(p):
            comps = p.split("/")
            i = next(i for i, c in enumerate(comps) if c[:1] == ".")
            tops.add("/".join(comps[:i + 1]))
    return tops


class HidingItems:
    """Hiding.items and its row groups (settings, guard, ignored, store, prefs and version: Hiding)."""

    def items(self, *, reveal: bool, settle: bool = True):
        """The /api/hiding/items body and the changes (Change list) settling the last update (unless
        settle=False: the route settles first, through the one ordered settle path) and a refresh of
        git's answers caused (for the caller to publish). Rows: the store's topmost hidden items,
        the shown paths and, while dotfiles or git-ignored files are shown, the visible topmost
        dotfiles and git-ignored items.
        Hidden folders are never walked."""
        store = self.store
        ch = [c for c in (store.settle_hiding() if settle else None,
                          store.refresh_ignored(force_tracked=False, listing=True)) if c is not None]
        with store._state_lock:
            hidden = list(store.hidden.values())
            dirs = set(store.dirs)
            files = set(store.entries)
        rules = self.guard.rules
        rows = self._hidden_rows(hidden, reveal)
        git = store.git_fn()
        rows += self._shown_rows(rules, dirs, files, git)
        dot_rows = [] if rules.dot else self._dot_rows(rules, dirs, files, git)
        rows += dot_rows
        rows += self._git_rows(rules, dirs, files, {r["path"] for r in dot_rows})
        rows.sort(key=lambda r: (_GROUP_ORDER[r["group"]], fold_rel(r["path"])))
        truncated = len(rows) > ITEMS_MAX
        body = {"root": self.settings.root, "version": self.version, "hide_git": self.prefs.hide_git,
                "hide_dot": self.prefs.hide_dot,
                "git_available": self.git_available(), "rows": rows[:ITEMS_MAX], "truncated": truncated}
        return body, ch

    def _hidden_rows(self, hidden, reveal: bool) -> list[dict]:
        """The store's topmost hidden items (denied ones only with reveal)."""
        ig = self.ignored
        rows = []
        for h in hidden:
            if h.reason == "deny" and not reveal:
                continue
            group = _GROUPS.get(h.reason, "user")
            if h.choice == "hide" and is_dot_path(h.path):
                group = "dot"
            elif h.choice == "hide" and ig is not None and ig.covers(h.path):
                group = "git"
            rows.append(_row(h.path, h.dir, group, False, h.rule, h.extra, h.choice))
        return rows

    def _shown_rows(self, rules, dirs: set[str], files: set[str], git) -> list[dict]:
        """The shown paths that something would hide (a git-ignored one keeps its row)."""
        guard, ig = self.guard, self.ignored
        rows = []
        for p in rules.show.values():
            if p not in dirs and p not in files:
                continue
            parent, _, name = p.rpartition("/")
            pv = guard.verdict(parent, git, rules=rules) if parent else None
            inherited = (pv.reason, pv.rule) if pv is not None and pv.kind == "partial" else None
            dv = guard.classify(p, name, inherited, git, rules=rules, skip_choice=True)
            if dv.reason is None:
                if not (ig is not None and ig.covers(p)):
                    continue
                group = "git"
            else:
                group = _GROUPS.get(dv.reason, "user")
            rows.append(_row(p, p in dirs, group, True, dv.rule, dv.reason == "ignore" and guard.is_extra(dv.rule),
                             "show"))
        return rows

    def _dot_rows(self, rules, dirs: set[str], files: set[str], git) -> list[dict]:
        """While dotfiles are shown: the visible topmost dotfiles without a choice."""
        rows = []
        for p in _dot_tops((*dirs, *files)):
            k = fold_rel(p)
            if (p not in dirs and p not in files) or k in rules.show or k in rules.hide:
                continue
            if self.guard.verdict(p, git, rules=rules).kind != "visible":
                continue
            rows.append(_row(p, p in dirs, "dot", True))
        return rows

    def _git_rows(self, rules, dirs: set[str], files: set[str], dot_rows: set[str]) -> list[dict]:
        """While git-ignored files are shown: the visible ones without a choice or a dot row."""
        ig = self.ignored
        if ig is None or ig.enabled:
            return []
        rows = []
        for p in ig.paths:
            parent = p.rpartition("/")[0]
            if (p not in dirs and p not in files) or (parent and parent not in dirs) or p in dot_rows:
                continue
            k = fold_rel(p)
            if k in rules.show or k in rules.hide:
                continue
            if self.guard.verdict(p, None, rules=rules).kind != "visible":
                continue  # partial for the ignore list (tracked or shown inside): not a git row
            rows.append(_row(p, p in dirs, "git", True))
        return rows
