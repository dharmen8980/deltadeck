"""A folder's saved hidden-file settings: the user's hide patterns, per-path show and hide
choices, whether dotfiles (names starting with ".") are hidden (hide_dot, on by default) and whether
git-ignored files are hidden (hide_git), kept in <data dir>/roots/<key>/hiding.json (never in the
folder; also in --read-only mode, like the changes history). Choices are exact root-relative paths,
matched folded. A v1 file is migrated when read."""

from __future__ import annotations

import fnmatch
import json
import logging
import os
import threading
from dataclasses import dataclass, field

from ..core.atomic import write_json_atomic
from ..core.layout import HIDING_FILE
from ..fs.pathnames import fold, fold_rel, nfc
from ..fs.relpath import check_rel
from ..fs.verdict import ALWAYS_HIDDEN
from .limits import MAX_CHOICES, MAX_RULES
from .rules import Rule, RuleError, literal_part, parse_rule

log = logging.getLogger("deltadeck")

PREFS_VERSION = 2  # the hiding.json format written (1: before per-path choices)
PREFS_LOCK = threading.Lock()  # every update re-reads, merges and writes hiding.json under it


@dataclass(frozen=True)
class HidingPrefs:
    hide_git: bool = False
    rules: tuple[str, ...] = ()
    show: tuple[str, ...] = ()  # exact root-relative paths (NFC), shown although a default hides them
    hide: tuple[str, ...] = ()  # exact paths hidden by the user
    hide_dot: bool = True  # names starting with "." are hidden (a file without the key: on)
    file_version: int = field(default=PREFS_VERSION, compare=False)  # 1: read from a v1 file (rewritten on update)


def hiding_disabled_reason(settings) -> str | None:
    """Like seen_disabled_reason: never write the settings inside the browsed folder."""
    if settings.root is None:
        return "no folder selected"
    if settings.data_dir_overlaps_root():
        return "hidden-file settings are off: the data dir overlaps the folder"
    return None


def prefs_path(settings) -> str:
    return os.path.join(settings.store_dir, HIDING_FILE)


def _always_hidden(name: str) -> bool:
    low = fold(name)
    return any(fnmatch.fnmatchcase(low, fold(p)) for p in ALWAYS_HIDDEN)


def clean_path(raw: object) -> str | None:
    """A choice path as stored (NFC), or None: not a normalised root-relative path (check_rel,
    PATH_MAX) or with an always-hidden component."""
    if not isinstance(raw, str):
        return None
    p = check_rel(nfc(raw), lambda _p: False)
    if p is None or any(_always_hidden(c) for c in p.split("/")):
        return None
    return p


def _v1_hide_path(rule: Rule) -> str | None:
    """The exact path of a v1 anchored literal rule ("/docs/old", escape_path output), or None."""
    if rule.kind != "anchored" or not rule.text.startswith("/"):
        return None
    lits = [literal_part(p) for p in rule.text[1:].split("/")]
    return "/".join(lits) if all(x is not None for x in lits) else None


def load_prefs(settings) -> HidingPrefs:
    """The folder's saved settings; anything missing, malformed or written for another root reads
    as the defaults. Invalid rules and paths are dropped. A v1 file is migrated in memory: exact
    (anchored literal) rules become hide paths, the built-in switches are dropped."""
    path = prefs_path(settings)
    try:
        with open(path, encoding="utf-8") as f:
            raw = json.load(f)
    except FileNotFoundError:
        return HidingPrefs()
    except (OSError, ValueError) as e:
        log.warning("hidden-file settings %s unreadable (%s); using the defaults", path, e)
        return HidingPrefs()
    if not isinstance(raw, dict) or raw.get("root") != settings.root:
        return HidingPrefs()
    v1 = raw.get("version") in (None, 1)
    rules: list[str] = []
    keys: set[str] = set()
    hide: dict[str, str] = {}
    show: dict[str, str] = {}
    raw_rules = raw.get("rules")
    for r in raw_rules if isinstance(raw_rules, list) else ():
        try:
            rule = parse_rule(r)
        except RuleError as e:
            log.info("hidden-file settings: dropping rule %r (%s)", r, e)
            continue
        if v1 and (p := clean_path(_v1_hide_path(rule))) is not None:
            hide.setdefault(fold_rel(p), p)
            continue
        k = fold(rule.text)
        if k not in keys and len(rules) < MAX_RULES:
            keys.add(k)
            rules.append(rule.text)
    if v1 and (raw.get("builtin_off") or raw.get("builtin_on")):
        log.info("hiding: per-entry built-in switches are gone; built-ins now never hide tracked files")

    def paths(key: str, into: dict[str, str]) -> None:
        got = raw.get(key)
        for p in got if isinstance(got, list) else ():
            c = clean_path(p)
            if c is None:
                log.info("hidden-file settings: dropping %s path %r", key, p)
                continue
            into.setdefault(fold_rel(c), c)

    if not v1:
        paths("hide", hide)
        paths("show", show)
    show = {k: p for k, p in show.items() if k not in hide}  # in both: hidden
    total = list(hide.items()) + list(show.items())
    if len(total) > MAX_CHOICES:
        log.warning("hidden-file settings: more than %d shown or hidden paths; the rest are dropped", MAX_CHOICES)
        keep = {k for k, _ in total[:MAX_CHOICES]}
        hide = {k: p for k, p in hide.items() if k in keep}
        show = {k: p for k, p in show.items() if k in keep}
    return HidingPrefs(raw.get("hide_git") is True, tuple(rules), tuple(show.values()), tuple(hide.values()),
                       hide_dot=raw.get("hide_dot") is not False, file_version=1 if v1 else PREFS_VERSION)


def save_prefs(settings, prefs: HidingPrefs) -> None:
    write_json_atomic(prefs_path(settings), {
        "version": PREFS_VERSION, "root": settings.root, "hide_git": prefs.hide_git, "hide_dot": prefs.hide_dot,
        "rules": list(prefs.rules),
        "show": list(prefs.show), "hide": list(prefs.hide)}, private=True)
