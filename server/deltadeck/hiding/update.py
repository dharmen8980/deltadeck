"""Hiding.update (HidingUpdater): validate a change of a folder's hidden-file settings, merge it into
the saved ones under PREFS_LOCK, save and install it. Which choice wins (PathGuard.classify): a
denied name always hides; then the path's own choice; then a pattern, its ignore-list entry, a
leading ".", what its folder inherited and git. A show choice keeps the folders above it visible
(only that path shows, the rest stays hidden); a folder hidden by a pattern or a hide choice hides
everything in it."""

from __future__ import annotations

import logging
from collections import Counter

from ..fs.pathnames import ancestors, fold, fold_rel, nfc
from ..fs.relpath import check_rel
from .limits import MAX_ADD, MAX_CHOICES, MAX_PATHS, MAX_RULES
from .prefs import (
    PREFS_LOCK,
    PREFS_VERSION,
    HidingPrefs,
    load_prefs,
    prefs_path,
    save_prefs,
)
from .rules import Rule, RuleError, UserRules, is_dot_path, parse_rule

log = logging.getLogger("deltadeck")


class HidingError(Exception):
    def __init__(self, status: int, detail: str, rule: str | None = None, path: str | None = None):
        super().__init__(detail)
        self.status = status
        self.detail = detail
        self.rule = rule
        self.path = path

    def to_json(self) -> dict:
        out = {"detail": self.detail}
        if self.rule is not None:
            out["rule"] = self.rule
        if self.path is not None:
            out["path"] = self.path
        return out


def _key(text: str) -> str:
    """remove_rules match a stored rule by its folded, normalised text."""
    try:
        return fold(parse_rule(text).text)
    except RuleError:
        return fold(text.strip()) if isinstance(text, str) else ""


def _clean_paths(raw) -> list[str]:
    out = []
    for p in raw:
        if not isinstance(p, str) or check_rel(nfc(p), lambda _p: False) is None:
            raise HidingError(400, "not a folder-relative path", path=p if isinstance(p, str) else None)
        out.append(nfc(p))
    return out


def _validate(add_rules, remove_rules, show, hide):
    if len(add_rules) > MAX_ADD:
        raise HidingError(400, f"at most {MAX_ADD} rules per update")
    if len(show) + len(hide) > MAX_PATHS:
        raise HidingError(400, f"at most {MAX_PATHS} paths per update")
    adds: list[Rule] = []
    for r in add_rules:
        try:
            adds.append(parse_rule(r))
        except RuleError as e:
            raise HidingError(400, str(e), r if isinstance(r, str) else None) from None
    show_p, hide_p = _clean_paths(show), _clean_paths(hide)
    both = {fold_rel(p) for p in show_p} & {fold_rel(p) for p in hide_p}
    if both:
        p = next(p for p in show_p if fold_rel(p) in both)
        raise HidingError(400, "the same path is in show and hide", path=p)
    removes = {_key(r) for r in remove_rules if isinstance(r, str)}
    return adds, removes, show_p, hide_p


def _merged_rules(saved, adds: list[Rule], removes: set[str]) -> list[str]:
    """2., 3.: the saved patterns without remove_rules, then add_rules not there yet."""
    rules = [r for r in saved if fold(r) not in removes]
    keys = {fold(r) for r in rules}
    for r in adds:
        k = fold(r.text)
        if k not in keys:
            keys.add(k)
            rules.append(r.text)
    if len(rules) > MAX_RULES:
        raise HidingError(400, f"at most {MAX_RULES} rules per folder")
    return rules


class _Choices:
    """The show and hide choices being merged (folded path -> spelling) and how many shown paths lie
    below each folder (keep). The rule set of the merge holds these very containers."""

    def __init__(self, shows: dict[str, str], hides: dict[str, str]):
        self.shows = shows
        self.hides = hides
        self.keep = Counter(a for k in shows for a in ancestors(k))

    def drop(self, k: str) -> None:
        if self.shows.pop(k, None) is not None:
            for a in ancestors(k):
                self.keep[a] -= 1
                if self.keep[a] <= 0:
                    del self.keep[a]
        self.hides.pop(k, None)

    def show(self, k: str, p: str) -> None:
        self.shows[k] = p
        for a in ancestors(k):
            self.keep[a] += 1


def _apply_hides(guard, ch: _Choices, hide_p: list[str], git, rset) -> None:
    """4. hide: the path, and nothing below it keeps a choice."""
    for p in hide_p:
        k = fold_rel(p)
        below = k + "/"
        for c in [c for c in (*ch.shows, *ch.hides) if c == k or c.startswith(below)]:
            ch.drop(c)
        if guard.verdict(p, git, rules=rset).kind in ("visible", "partial"):
            ch.hides[k] = p


def _apply_shows(guard, ch: _Choices, show_p: list[str], git, rset) -> None:
    """5. show: only what is still hidden, and never past a folder the user hid."""
    for p in show_p:
        k = fold_rel(p)
        ch.drop(k)
        v, at = guard.verdict_at(p, git, rules=rset)
        if v.kind == "visible" or v.kind == "partial":
            continue
        v, at = guard.verdict_at(p, git, rules=rset, assume_show=True)
        if v.kind == "never":
            raise HidingError(400, f"{p} is never shown", path=p)
        if v.reason == "deny":
            raise HidingError(400, f"{p} is protected", path=p)
        if v.kind == "hidden":
            raise HidingError(400, f"{p} is inside {at}, hidden by your rule; show that first",
                              rule=v.rule or at, path=p)
        ch.show(k, p)


def _drop_needless_shows(guard, ig, ch: _Choices, git, rset) -> None:
    """6. show choices nothing hides any more (a built-in entry or a pattern gone) are dropped: the
    path is visible without them. Like items(), a git-ignored path keeps its choice."""
    for k, p in sorted(ch.shows.items()):
        parent, _, name = p.rpartition("/")
        pv = guard.verdict(parent, git, rules=rset) if parent else None
        if pv is not None and pv.kind not in ("visible", "partial"):
            continue  # inside a hidden folder: kept for when that folder shows again
        inherited = (pv.reason, pv.rule) if pv is not None and pv.kind == "partial" else None
        dv = guard.classify(p, name, inherited, git, rules=rset, skip_choice=True)
        if dv.kind == "visible" and not (ig is not None and ig.covers(p)):
            ch.drop(k)


def _without(choices: dict[str, str], only) -> dict[str, str]:
    return {k: p for k, p in choices.items() if not only(k, p)}


class HidingUpdater:
    """Hiding.update and its steps (settings, guard, ignored, store, prefs and version: Hiding)."""

    def update(self, hide_git: bool | None = None, add_rules=(), remove_rules=(), show=(), hide=(),
               hide_dot: bool | None = None) -> dict:
        """Validate, save and install; applied in order: hide_git, hide_dot, remove_rules, add_rules, hide,
        show (all or nothing), then show choices that no longer show anything are dropped. Returns the new state. The tree follows in settle (Store.begin_hiding:
        verdicts and reads follow the new settings at once). Uses what git was last found to ignore
        and track (kept up to date by the watcher and the passes; asked again after the update):
        no git runs here. HidingError: nothing changed."""
        if not self.enabled:
            raise HidingError(409, self.disabled_reason or "hidden-file settings are off")
        add_rules, remove_rules = list(add_rules or ()), list(remove_rules or ())
        show, hide = list(show or ()), list(hide or ())
        if hide_git is None and hide_dot is None and not (add_rules or remove_rules or show or hide):
            raise HidingError(400, "nothing to change")
        adds, removes, show_p, hide_p = _validate(add_rules, remove_rules, show, hide)
        with PREFS_LOCK:
            cur = load_prefs(self.settings)  # another viewer sharing the data dir may have written it
            new = self._merge(cur, hide_git, hide_dot, adds, removes, show_p, hide_p)
            self._save(cur, new)
            self._install_later(new)
        return self.state()

    def _merge(self, cur: HidingPrefs, hide_git, hide_dot, adds, removes, show_p, hide_p) -> HidingPrefs:
        guard, ig = self.guard, self.ignored
        shows = {fold_rel(p): p for p in cur.show}
        hides = {fold_rel(p): p for p in cur.hide}
        # 1. hide_git: the group header means "all of them, also future ones"
        git_on = cur.hide_git if hide_git is None else bool(hide_git)
        if git_on != cur.hide_git and ig is not None and ig.paths:
            gpaths = {fold_rel(p) for p in ig.paths}
            bare = self._bare_rules(cur, cur.hide_dot)

            def git_only(k: str, p: str) -> bool:
                if not (k in gpaths or any(a in gpaths for a in ancestors(k))):
                    return False
                return guard.verdict(p, None, rules=bare).kind == "visible"

            shows, hides = _without(shows, git_only), _without(hides, git_only)
        # 1b. hide_dot: likewise for the choices of paths only a leading "." hides
        dot_on = cur.hide_dot if hide_dot is None else bool(hide_dot)
        if dot_on != cur.hide_dot:
            nodot = self._bare_rules(cur, False)

            def dot_only(_k: str, p: str) -> bool:
                return is_dot_path(p) and guard.verdict(p, None, rules=nodot).kind == "visible"

            shows, hides = _without(shows, dot_only), _without(hides, dot_only)
        rules = _merged_rules(cur.rules, adds, removes)
        ch = _Choices(shows, hides)
        rset = guard.make_rules(UserRules(parse_rule(r) for r in rules), ch.shows, ch.hides, ch.keep,
                                guard.tracked_keep, (), dot=dot_on)
        git = ig.contains if ig is not None and git_on else None
        _apply_hides(guard, ch, hide_p, git, rset)
        _apply_shows(guard, ch, show_p, git, rset)
        _drop_needless_shows(guard, ig, ch, git, rset)
        if len(ch.shows) + len(ch.hides) > MAX_CHOICES:
            raise HidingError(400, f"too many hidden or shown paths ({MAX_CHOICES})")
        return HidingPrefs(git_on, tuple(rules), tuple(ch.shows.values()), tuple(ch.hides.values()), dot_on)

    def _bare_rules(self, cur: HidingPrefs, dot: bool):
        """cur's patterns without choices or git: a path the ignore list or a pattern hides keeps
        its choice when git or dotfile hiding flips."""
        guard = self.guard
        return guard.make_rules(UserRules(parse_rule(r) for r in cur.rules), {}, {},
                                frozenset(), guard.tracked_keep, frozenset(), dot=dot)

    def _save(self, cur: HidingPrefs, new: HidingPrefs) -> None:
        if new != cur or cur.file_version != PREFS_VERSION:
            try:
                save_prefs(self.settings, new)
            except OSError as e:
                log.warning("could not save %s: %s", prefs_path(self.settings), e)
                raise HidingError(500, "could not save hidden-file settings") from None

    def _install_later(self, new: HidingPrefs) -> None:
        """Install new into the guard (and GitIgnored) through the store; settle applies it."""
        ig, git_on = self.ignored, new.hide_git
        if new != self.prefs or (ig is not None and ig.enabled != git_on):
            def swap():
                self._install_rules(new)
                if ig is None or ig.enabled == git_on:
                    return set()
                return ig.set_enabled(git_on, refresh=False)  # never waits for a git query

            self.store.begin_hiding(swap)
            self.version += 1
