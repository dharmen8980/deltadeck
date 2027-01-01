"""How the tree judges its items (TreeVerdicts): a path's verdict with the git callback, what a
folder's children inherit, and the two-step install of new hiding rules (begin_hiding, then
settle_hiding brings the tree in line)."""

from __future__ import annotations

from ..fs.pathnames import fold_rel
from ..fs.verdict import Verdict
from .entries import Change
from .scopes import minimal_scopes

INSIDE = ("inside",)  # TreeVerdicts._ctx: the folder lies inside a hidden one (or is hidden itself)


class TreeVerdicts:
    """Store's verdicts and its hiding-rules install (begin_hiding, settle_hiding)."""

    def git_fn(self):
        """The git callback of PathGuard.classify: what git ignores, only while the folder hides it."""
        ig = self.ignored
        return ig.contains if ig is not None and ig.enabled else None

    def verdict(self, rel: str) -> Verdict:
        return self.guard.verdict(rel, self.git_fn())

    def rel_hidden(self, rel: str) -> bool:
        """guard.rel_hidden, plus paths git ignores (while hidden)."""
        return self.verdict(rel).kind in ("never", "hidden")

    def hidden_reason(self, rel: str) -> str | None:
        """"always", "deny", "ignore", "user", "dot", "git" or None (visible, also a partial folder)."""
        v = self.verdict(rel)
        return "always" if v.kind == "never" else v.reason if v.kind == "hidden" else None

    def in_hidden_dir(self, rel: str) -> bool:
        """rel lies inside a hidden folder (events there are not processed)."""
        parent = rel.rpartition("/")[0]
        return bool(parent) and self.rel_hidden(parent)

    def _ctx(self, d: str, memo: dict, git, rules):
        """What d's children inherit: None (d is visible), (reason, rule) (d is partial) or INSIDE
        (d is hidden or inside a hidden folder). Top-down from the nearest known ancestor; memo:
        per batch, keyed ("ctx", d) (also ("fr", d): the folded path)."""
        if not d:
            return None
        hit = memo.get(("ctx", d), False)
        if hit is not False:
            return hit
        comps = d.split("/")
        i = len(comps) - 1
        ctx = None
        while i > 0:
            h = memo.get(("ctx", "/".join(comps[:i])), False)
            if h is not False:
                ctx = h
                break
            i -= 1
        prefix = "/".join(comps[:i])
        guard = self.guard
        for c in comps[i:]:
            fparent = self._fold_of(prefix, memo)
            prefix = f"{prefix}/{c}" if prefix else c
            if ctx is not INSIDE:
                v = guard.classify(prefix, c, ctx, git, rules=rules, fparent=fparent)
                ctx = INSIDE if v.kind in ("never", "hidden") else (v.reason, v.rule) if v.kind == "partial" else None
            memo[("ctx", prefix)] = ctx
        return ctx

    @staticmethod
    def _fold_of(d: str, memo: dict) -> str:
        if not d:
            return ""
        key = ("fr", d)
        f = memo.get(key)
        if f is None:
            f = memo[key] = fold_rel(d)
        return f

    def _judge(self, rel: str, is_dir: bool, memo: dict, git, rules):
        """A comparable state of a known item: INSIDE, the (kind, reason, rule, choice) of a
        hidden one, else what a folder's children inherit (None for files)."""
        parent, _, name = rel.rpartition("/")
        ctx = self._ctx(parent, memo, git, rules)
        if ctx is INSIDE:
            return INSIDE
        v = self.guard.classify(rel, name, ctx, git, rules=rules, fparent=self._fold_of(parent, memo))
        if v.kind in ("never", "hidden"):
            return v.kind, v.reason, v.rule, v.choice
        return (v.reason, v.rule) if is_dir and v.kind == "partial" else None

    def begin_hiding(self, swap) -> None:
        """Install new hiding rules (swap() -> the paths git hiding changed) without touching the
        tree: verdicts, reads and new scans follow them at once; settle_hiding brings the tree in
        line. Several installs before a settle are settled together (from the first one's rules)."""
        with self._hiding_lock:
            base = self._hiding_base
            if base is None:
                base = (self.guard.rules, self.git_fn(), set())
            base[2].update(swap() or ())
            self._hiding_base = base

    def hiding_pending(self) -> bool:
        return self._hiding_base is not None

    def known_count(self) -> int:
        """The items settle_hiding judges (its cost)."""
        return len(self.entries) + len(self.dirs) + len(self.hidden)

    def settle_hiding(self) -> Change | None:
        """Rescan what the rules installed by begin_hiding affect, under the scan lock (None if
        nothing is pending): every known item is judged with the rules the tree was scanned with
        and the current ones (O(known items)); newly hidden paths are reported deleted, newly
        visible ones added (their folders walked), a folder whose children inherit something else
        is rescanned, with hidden_changed."""
        with self._scan_lock:
            with self._hiding_lock:
                base, self._hiding_base = self._hiding_base, None
                new_rules, new_git = self.guard.rules, self.git_fn()
            if base is None:
                return None
            old_rules, old_git, cands = base
            with self._state_lock:
                known = [*((d, True) for d in self.dirs), *((p, False) for p in self.entries),
                         *((p, h.dir) for p, h in self.hidden.items())]
            m_old: dict = {}
            m_new: dict = {}
            for p, is_dir in known:
                if self._judge(p, is_dir, m_old, old_git, old_rules) != self._judge(p, is_dir, m_new, new_git, new_rules):
                    cands.add(p)
            if not cands:
                return None
            return self._apply_scopes_locked(minimal_scopes(cands), refreshed=True)

    def reapply_hiding(self, swap) -> Change | None:
        """begin_hiding + settle_hiding in one go."""
        self.begin_hiding(swap)
        return self.settle_hiding()
