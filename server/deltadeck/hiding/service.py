"""Hiding: one folder's hidden-file settings, installed into its PathGuard (user patterns, choices,
the tracked keep set, hide_dot) and GitIgnored (hide_git). The mixins hold its parts: tracked.py
(refresh_tracked), update.py (update), settle.py (settle, settle_after_update) and items.py (items)."""

from __future__ import annotations

import asyncio
import threading

from ..fs.verdict import ALWAYS_HIDDEN
from .items import HidingItems
from .limits import MAX_ADD, MAX_CHOICES, MAX_PATHS, MAX_RULE_LEN, MAX_RULES
from .prefs import HidingPrefs, hiding_disabled_reason
from .rules import UserRules, parse_rule
from .settle import HidingSettler
from .tracked import HidingTracked
from .update import HidingUpdater


class Hiding(HidingTracked, HidingUpdater, HidingSettler, HidingItems):
    """One folder's hiding settings, installed into its PathGuard (user patterns, choices, the
    tracked keep set, hide_dot) and GitIgnored (hide_git). update() saves them and reapplies them to the live
    tree; items() lists what is hidden for the Hidden files dialog."""

    def __init__(self, settings, guard, ignored, store, git_available_fn):
        self.settings = settings
        self.guard = guard
        self.ignored = ignored
        self.store = store
        self.git_available_fn = git_available_fn
        self.disabled_reason = hiding_disabled_reason(settings)
        self.enabled = self.disabled_reason is None
        self.prefs = HidingPrefs()
        self.version = 0
        self.on_change = None  # async (Change) -> None: the app's change publisher (SSE + search index)
        self._tracked: dict[str, str] = {}  # tracked_keep: folded path -> spelling
        self._tracked_lock = threading.Lock()
        self._tracked_at: float | None = None
        self._tracked_failing = False
        self._settle_lock = asyncio.Lock()  # one settle at a time (they coalesce: see settle)
        self._tasks: set[asyncio.Task] = set()  # settles still running after their update answered

    def _install_rules(self, prefs: HidingPrefs) -> None:
        self.guard.set_rules(UserRules(parse_rule(r) for r in prefs.rules), prefs.show, prefs.hide,
                             dot=prefs.hide_dot)
        self.prefs = prefs

    def install(self, prefs: HidingPrefs) -> None:
        """At create_app time (before the first scan): no rescan."""
        self._install_rules(prefs)
        if self.ignored is not None:
            self.ignored.enabled = prefs.hide_git

    def git_available(self) -> bool:
        try:
            return bool(self.git_available_fn())
        except Exception:  # noqa: BLE001 - never let git detection break the settings
            return False

    def state(self) -> dict:
        return {
            "root": self.settings.root, "enabled": self.enabled, "disabled_reason": self.disabled_reason,
            "version": self.version, "hide_git": self.prefs.hide_git, "hide_dot": self.prefs.hide_dot,
            "git_available": self.git_available(),
            "rules": list(self.prefs.rules), "show": list(self.prefs.show), "hide": list(self.prefs.hide),
            "extra": list(self.settings.ignore_extra), "always": [*ALWAYS_HIDDEN],
            "deny": list(self.settings.deny),
            "limits": {"max_rules": MAX_RULES, "max_rule_len": MAX_RULE_LEN, "max_add": MAX_ADD,
                       "max_paths": MAX_PATHS, "max_choices": MAX_CHOICES},
        }

    async def publish(self, changes, client: str | None = None, state: bool = True) -> None:
        """On the event loop: the "change" events (the search index follows in the background),
        then "hiding" (unless state=False)."""
        if changes is not None and not isinstance(changes, (list, tuple)):
            changes = [changes]
        for change in changes or ():
            if change is not None and self.on_change is not None:
                await self.on_change(change, wait=False)
        if not state:
            return
        data = self.state()
        if client:
            data["client"] = client
        self.store.publish_event("hiding", data)
