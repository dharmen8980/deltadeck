"""Listing inside hidden items: the direct children of one hidden folder (/api/hidden) and
bounded file counts below hidden items (/api/hiding/count). Hidden folders are never walked for the
tree; these read them only when asked."""

from __future__ import annotations

import os
import stat as stat_mod
import time
from typing import TYPE_CHECKING

from ..fs.pathnames import fold_rel
from ..fs.relpath import PathError
from ..fs.verdict import DENIED, Verdict
from .gitignored import HiddenEntry
from .limits import COUNT_BUDGET_ENTRIES, COUNT_BUDGET_S, COUNT_CAP, HIDDEN_LIST_MAX

if TYPE_CHECKING:
    from ..fs.guard import PathGuard


def list_hidden_dir(store, guard: PathGuard, rel: str | None, *, include_denied: bool) -> dict:
    """The /api/hidden body: the direct children of one hidden folder, dirs first, then files.
    Each child is judged as if its folder were partial (deny > its own choice > its own ignore
    entry > a user pattern > the folder's reason); rule is left out when it is the folder's."""
    r = guard.resolve(rel, allow="denied" if include_denied else "ignored")
    try:
        lst = os.lstat(r.abs)
    except OSError:
        raise PathError(404, "not found")
    if stat_mod.S_ISLNK(lst.st_mode) or not stat_mod.S_ISDIR(lst.st_mode):
        raise PathError(400, "not a directory")
    v = store.verdict(r.rel)
    if v.kind != "hidden":
        raise PathError(400, "not a hidden folder")
    reason, rule = v.reason, v.rule
    inherited = (reason, rule)
    git = store.git_fn()
    rules = guard.rules
    fparent = fold_rel(r.rel)
    found: list[tuple] = []  # (is file, folded name, name, verdict, path, is symlink)
    try:
        it = os.scandir(r.abs)
    except OSError:
        raise PathError(404, "not found")
    with it:
        for de in it:
            name = de.name
            if guard.excluded and guard.is_excluded(de.path):
                continue
            child = f"{r.rel}/{name}"
            cv = guard.classify(child, name, inherited, git, rules=rules, fparent=fparent)
            if cv.kind == "never":
                continue
            if reason == "deny" and cv.reason != "deny":
                cv = DENIED  # everything in a protected folder is protected
            elif cv.kind != "hidden":
                cv = Verdict("hidden", reason, rule, cv.choice)  # shown or kept: still inside a hidden folder
            if cv.reason == "deny" and not include_denied:
                continue
            try:
                is_dir, is_link = de.is_dir(), de.is_symlink()
            except OSError:
                continue
            if is_dir and is_link:
                continue  # symlinked directories are never descended
            found.append((not is_dir, name.casefold(), name, cv, de.path, is_link))
    found.sort(key=lambda t: t[:3])
    entries: list[dict] = []
    truncated = False
    for is_file, _, name, cv, path, is_link in found:
        if len(entries) >= HIDDEN_LIST_MAX:
            truncated = True
            break
        crule = None if (cv.reason, cv.rule) == inherited else cv.rule
        extra = cv.reason == "ignore" and guard.is_extra(crule)
        e = HiddenEntry(f"{r.rel}/{name}", name, not is_file, cv.reason, crule, extra, cv.choice).to_json()
        if is_file:
            if is_link:
                st = guard.file_ok(path)
            else:
                try:
                    st = os.lstat(path)
                except OSError:
                    st = None
                if st is not None and not stat_mod.S_ISREG(st.st_mode):
                    st = None
            if st is None:
                continue
            e["size"] = st.st_size
            e["mtime"] = st.st_mtime_ns / 1e9
        entries.append(e)
    return {"path": r.rel, "reason": reason, "truncated": truncated, "entries": entries}


def count_files(guard: PathGuard, paths, *, reveal: bool) -> dict:
    """The /api/hiding/count body: regular files and file symlinks below each path (1 for a file),
    up to COUNT_CAP ("more"). Symlinked folders are not followed; .git, temp files and the data
    dir are not counted, denied names neither without reveal. The request reads at most
    COUNT_BUDGET_ENTRIES directory entries or runs COUNT_BUDGET_S: paths not finished by then
    are null (ask again). Missing or refused paths are left out."""
    counts: dict[str, dict | None] = {}
    budget = COUNT_BUDGET_ENTRIES
    deadline = time.monotonic() + COUNT_BUDGET_S
    out_of_budget = False
    for rel in paths:
        if rel in counts:
            continue
        try:
            r = guard.resolve(rel, allow="denied" if reveal else "ignored")
            lst = os.lstat(r.abs)
        except (PathError, OSError):
            continue
        if not stat_mod.S_ISDIR(lst.st_mode):
            if stat_mod.S_ISREG(lst.st_mode) or stat_mod.S_ISLNK(lst.st_mode):
                counts[rel] = {"files": 1, "more": False}
            continue
        if out_of_budget:
            counts[rel] = None
            continue
        files = 0
        more = False
        stack = [r.abs]
        while stack and not more:
            d = stack.pop()
            try:
                it = os.scandir(d)
            except OSError:
                continue
            with it:
                for de in it:
                    budget -= 1
                    if budget < 0 or (budget % 1000 == 0 and time.monotonic() > deadline):
                        out_of_budget = True
                        break
                    name = de.name
                    if guard.is_always_hidden(name) or (not reveal and guard.is_denied(name)):
                        continue
                    if guard.excluded and guard.is_excluded(de.path):
                        continue
                    try:
                        if de.is_dir(follow_symlinks=False):
                            stack.append(de.path)
                        elif de.is_file(follow_symlinks=False) or (de.is_symlink() and de.is_file()):
                            files += 1
                            if files > COUNT_CAP:
                                more = True
                                break
                    except OSError:
                        continue
            if out_of_budget:
                break
        if out_of_budget and not more:
            counts[rel] = None
        else:
            counts[rel] = {"files": min(files, COUNT_CAP), "more": more}
    return {"counts": counts}
