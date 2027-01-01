"""Store: the in-memory tree of one root, composed from its parts: verdicts.py (TreeVerdicts),
scan.py (TreeScanner), apply.py (TreeApplier: rescans, rename inference, commits), backstop.py
(TreeBackstop: the passes deltadeck.reconcile schedules), scopes.py (TreeScopes) and pubsub.py
(Broadcaster, held as `bus`: the live-update streams)."""

from __future__ import annotations

import threading

from ..fs.guard import PathGuard
from ..hiding import GitIgnored, HiddenEntry
from .apply import TreeApplier
from .backstop import TreeBackstop
from .entries import Change, Entry
from .pubsub import STREAM_CLOSED, Broadcaster
from .scan import TreeScanner
from .scopes import TreeScopes
from .verdicts import TreeVerdicts


class Store(TreeVerdicts, TreeScanner, TreeApplier, TreeBackstop, TreeScopes):
    def __init__(self, guard: PathGuard, ignored: GitIgnored | None = None):
        self.guard = guard
        self.root = guard.root
        self.ignored = ignored  # what git ignores (None: no git awareness, as in tests)
        self.hiding = None  # hiding.Hiding (set by the app): refresh_ignored refreshes its tracked keep set
        self.entries: dict[str, Entry] = {}
        self.dirs: set[str] = set()
        # the topmost hidden items of visible directories (never walked): path -> HiddenEntry
        self.hidden: dict[str, HiddenEntry] = {}
        self.version = 0
        self._state_lock = threading.Lock()
        self._scan_lock = threading.Lock()
        self._kind_cache: dict[tuple[str, int, int], str] = {}
        # in-root file symlinks: link rel path -> target rel path. The watcher only reports
        # the target when it changes, so rescans of a target scope also re-stat its links.
        self._links: dict[str, str] = {}
        # directory -> dir_sig when last listed ('' = the root): what the directory pass compares
        self._dir_sigs: dict[str, tuple[int, int, int] | None] = {}
        self.bus = Broadcaster()
        # hiding rules installed but not applied to the tree yet (begin_hiding, settle_hiding):
        # (the rules and git callback the tree was scanned with, paths git hiding changed) or None
        self._hiding_lock = threading.Lock()
        self._hiding_base: tuple | None = None

    # --- reading ----------------------------------------------------------
    def snapshot(self, denied: bool = True) -> dict:
        """The tree, with the number of topmost hidden items ("deny" ones only if denied). Visible
        files and folders git ignores (shown by default, or by a show choice) are marked: "ignored"
        on the file, and "ignored_dirs" (every such folder, also inside one)."""
        ig = self.ignored
        gi = ig.contains if ig is not None and ig.paths else None
        memo: dict[str, bool] = {"": False}

        def covered(d: str) -> bool:  # d or a folder above it is ignored (O(1) per folder, memoised)
            hit = memo.get(d)
            if hit is None:
                hit = memo[d] = gi(d) or covered(d.rpartition("/")[0])
            return hit

        with self._state_lock:
            files = []
            for p, e in sorted(self.entries.items()):
                j = e.to_json()
                if gi is not None and (gi(p) or covered(p.rpartition("/")[0])):
                    j["ignored"] = True
                files.append(j)
            dirs = sorted(self.dirs)
            n = len(self.hidden) if denied else sum(1 for h in self.hidden.values() if h.reason != "deny")
            version = self.version
        ignored_dirs = [d for d in dirs if covered(d)] if gi is not None else []
        return {"files": files, "dirs": dirs, "ignored_dirs": ignored_dirs, "version": version, "hidden_count": n}

    def refresh_ignored(self, force_tracked: bool = True, listing: bool = False, git: bool = True) -> Change | None:
        """Ask git again what it ignores (git=True; listing: throttled, for the Hidden files dialog)
        and which files it tracks in ignore-list folders (Hiding.refresh_tracked, throttled unless
        force_tracked); rescan the paths whose verdict changed (newly hidden files are reported
        deleted, newly visible ones added; ignored_changed: the dimmed items changed). git runs
        before the scan lock is taken: a slow query never blocks a hide or show."""
        ig, hiding = self.ignored, self.hiding
        if ig is None and hiding is None:
            return None
        gchanged = (ig.refresh_for_listing() if listing else ig.refresh()) if ig is not None and git else set()
        tracked = (hiding.refresh_tracked(force_tracked) or ()) if hiding is not None else ()
        if not gchanged and not tracked:
            return None
        with self._scan_lock:
            return self._apply_scopes_locked(list(tracked), refreshed=True, git_changed=gchanged)

    def _known(self, p: str) -> bool:
        return p in self.entries or p in self.dirs

    def get(self, path: str) -> Entry | None:
        with self._state_lock:
            return self.entries.get(path)

    def all_entries(self) -> list[Entry]:
        with self._state_lock:
            return list(self.entries.values())

    # --- live-update streams (bus) ------------------------------------------
    def subscribe(self):
        return self.bus.subscribe()

    def unsubscribe(self, q) -> None:
        self.bus.unsubscribe(q)

    def subscriber_count(self) -> int:
        return self.bus.subscriber_count()

    def close_streams(self) -> None:
        """End every live-update stream (the app is shutting down); event loop thread only."""
        self.bus.put(STREAM_CLOSED)

    def publish(self, change: Change) -> None:
        """Must be called on the event loop thread."""
        self.bus.put(change.to_json())

    def publish_event(self, event: str, data: dict) -> None:
        """Another SSE event type on the same stream (e.g. "seen"); event loop thread only."""
        self.bus.put((event, data))
