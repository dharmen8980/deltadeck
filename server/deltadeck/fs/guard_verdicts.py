"""PathGuard's verdicts: how the hiding rules judge one root-relative path, and the on-disk
spelling checks (a case- or normalisation-insensitive filesystem opens other spellings)."""

from __future__ import annotations

import os
from collections.abc import Callable

from .pathnames import fold, fold_rel
from .verdict import DENIED, HIDE_CHOICE, NEVER, SHOWN, STOP, VISIBLE, Rules, Verdict


class GuardVerdicts:
    """Mixed into PathGuard (fs/guard.py), whose rules, name rules and listings it reads."""

    def classify(self, rel: str, name: str, inherited: tuple[str, str | None] | None = None,
                 git: Callable[[str], bool] | None = None, *, rules: Rules | None = None,
                 fparent: str | None = None, keep: bool = False, skip_choice: bool = False) -> Verdict:
        """One path whose parent is visible or partial (inherited: the partial parent's (reason,
        rule)). Precedence: never > deny > the path's own show/hide choice > a user pattern >
        its ignore entry > a name starting with "." (while hide_dot) > inherited > git (git(rel),
        passed only while git-ignored files are hidden). A hiding default is lifted to "partial"
        when the path is kept: tracked (built-in entries only) or an ancestor of a show choice
        (ignore, dot and git; never "user").
        fparent: the folded parent path if known; keep: treat rel as an ancestor of a show choice;
        skip_choice: the default verdict (rel's own choice left out)."""
        r = self._rules if rules is None else rules
        nr = self.name_reason(name)
        if nr == "always":
            return NEVER
        if nr == "deny":
            return DENIED
        fr = None
        if not skip_choice and (r.show or r.hide):
            fr = self._fold_child(rel, name, fparent)
            if fr in r.hide:
                return HIDE_CHOICE
            if fr in r.show:
                return SHOWN
        if r.user.rules:  # a user pattern beats the ignore list and is never lifted
            if fr is None:
                fr = self._fold_child(rel, name, fparent)
            rule = r.user.match_at(fr.split("/"))
            if rule is not None:
                return Verdict("hidden", "user", rule)
        if nr == "ignore":
            reason, rule = "ignore", self.ignore_rule(name)
        elif r.dot and name[:1] == ".":
            reason, rule = "dot", None
        else:
            rule = None
            if inherited is not None:
                reason, rule = inherited
            elif git is not None and git(rel):
                reason = "git"
            else:
                return VISIBLE
        if reason == "user":
            return Verdict("hidden", "user", rule)
        if keep:
            return Verdict("partial", reason, rule)
        if (reason == "ignore" and r.tracked and rule not in self._extra_set) or r.show_keep:
            if fr is None:
                fr = self._fold_child(rel, name, fparent)
            if reason == "ignore" and rule not in self._extra_set and fr in r.tracked:
                return Verdict("partial", reason, rule)
            if fr in r.show_keep:
                return Verdict("partial", reason, rule)
        return Verdict("hidden", reason, rule)

    @staticmethod
    def _fold_child(rel: str, name: str, fparent: str | None) -> str:
        if fparent is None:
            return fold_rel(rel)
        return f"{fparent}/{fold(name)}" if fparent else fold(name)

    def verdict_at(self, rel: str, git: Callable[[str], bool] | None = None, *, rules: Rules | None = None,
                   assume_show: bool = False) -> tuple[Verdict, str]:
        """(verdict, where it was decided): classify for each component, top-down from the root;
        the first "never" or "hidden" hides everything below it. assume_show: as if rel had a
        show choice (its ancestors kept). O(depth)."""
        comps = [c for c in rel.split("/") if c and c != "."]
        if not comps:
            return VISIBLE, ""
        if self.excluded and self.is_excluded(os.path.join(self.root, *comps)):
            return NEVER, rel
        r = self._rules if rules is None else rules
        inherited = None
        prefix = fprefix = ""
        v = VISIBLE
        last = len(comps) - 1
        for i, c in enumerate(comps):
            prefix = f"{prefix}/{c}" if prefix else c
            if assume_show and i == last:
                v = self.classify(prefix, c, inherited, git, rules=r, fparent=fprefix, keep=True)
                return (v if v.kind == "never" or v.reason == "deny" else SHOWN), prefix
            v = self.classify(prefix, c, inherited, git, rules=r, fparent=fprefix, keep=assume_show)
            if v.kind in STOP:
                if v.kind == "hidden" and v.reason != "deny":  # a denied or never-shown name below still wins
                    for c2 in comps[i + 1:]:
                        prefix = f"{prefix}/{c2}"
                        nr = self.name_reason(c2)
                        if nr == "always":
                            return NEVER, prefix
                        if nr == "deny":
                            return DENIED, prefix
                    prefix = "/".join(comps[:i + 1])
                return v, prefix
            inherited = (v.reason, v.rule) if v.kind == "partial" else None
            fc = fold(c)
            fprefix = f"{fprefix}/{fc}" if fprefix else fc
        return v, prefix

    def verdict(self, rel: str, git: Callable[[str], bool] | None = None, *, rules: Rules | None = None) -> Verdict:
        return self.verdict_at(rel, git, rules=rules)[0]

    def hidden_reason(self, rel: str) -> str | None:
        """"always" for a never-shown path, the reason of a hidden one ("deny", "ignore", "user", "dot";
        "git" only from Store.hidden_reason), None if visible."""
        v = self.verdict(rel)
        return "always" if v.kind == "never" else v.reason if v.kind == "hidden" else None

    def _ignore_hidden(self, rel: str) -> bool:
        v = self.verdict(rel)
        return v.kind == "hidden" and v.reason == "ignore"

    def rel_hidden(self, rel: str) -> bool:
        """True if a root-relative POSIX path is never shown or hidden (names, patterns, choices;
        what git ignores is Store.rel_hidden's)."""
        return self.verdict(rel).kind in STOP

    def disk_names(self, rel: str) -> list[str] | None:
        """Map each component of a root-relative path to the name(s) that really exist on disk.

        Returns one canonical name per component, or None if some component cannot be matched
        to a directory entry (or is ambiguous). Deny checks must run on these names, because a
        case/normalisation-insensitive filesystem may open 'secret.txt' for a request spelled
        differently (for example with U+017F)."""
        cur = self.root
        out: list[str] = []
        for c in rel.split("/"):
            if not c or c == ".":
                continue
            try:
                entries = self._listdir(cur)
            except OSError:
                return None
            if c in entries:
                name = c
            else:
                k = fold(c)
                cands = [e for e in entries if fold(e) == k]
                if len(cands) != 1:
                    return None
                name = cands[0]
            out.append(name)
            cur = os.path.join(cur, name)
        return out

    def disk_hidden(self, rel: str) -> bool:
        """True if the on-disk spelling of rel is hidden, or rel cannot be mapped to disk."""
        names = self.disk_names(rel)
        return names is None or self.rel_hidden("/".join(names))
