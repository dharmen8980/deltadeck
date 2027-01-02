"""The services of one root's app, built in dependency order: the path guard, git, the tree (Store)
with its hide rules, the editor, the search index, the PDF renderer and the change detection."""

from __future__ import annotations

import asyncio
import concurrent.futures
import logging
import os
from dataclasses import dataclass

from ..config.settings import Settings
from ..core.layout import SEARCH_DIR
from ..edit import Editor
from ..fs.guard import PathGuard
from ..git.link import GitLink
from ..hiding import GitIgnored, Hiding, HidingPrefs, load_prefs
from ..pdf.renderer import PdfRenderer
from ..search import SearchIndex
from ..tree import Change, Store
from ..watch import Reconciler, backstop_intervals
from .config_payload import find_repo_prefix

log = logging.getLogger("deltadeck")


def make_pdf_renderer(settings: Settings):
    """--desktop: rendered by the Electron shell over its bridge; else Playwright + system Chrome
    (playwright itself is only imported on the first export)."""
    if settings.desktop:
        # local: deltadeck.desktop imports deltadeck.roots, which imports api.app (this module's importer)
        from ..desktop import BridgeClient, BridgePdfRenderer

        return BridgePdfRenderer(settings.port, BridgeClient(settings.bridge_url, settings.bridge_token))
    return PdfRenderer(settings.port)


def search_index_dir(settings: Settings) -> str | None:
    """<data_dir>/search, or None when the data dir overlaps the root (read-only mode never writes
    inside the browsed folder; the index then goes to a temporary file, see deltadeck.search)."""
    if settings.data_dir_overlaps_root():
        return None
    return os.path.join(settings.data_dir, SEARCH_DIR)


def _index_done(fut: concurrent.futures.Future) -> None:
    if not fut.cancelled() and fut.exception() is not None:
        log.error("search index: applying a change failed", exc_info=fut.exception())


class ChangeFeed:
    """Publishes each change to the tree's subscribers and applies it to the search index, one at a
    time in the order they were published."""

    def __init__(self, store: Store, index: SearchIndex):
        self.store = store
        self.index = index
        self.pool = concurrent.futures.ThreadPoolExecutor(1, thread_name_prefix="search-apply")

    async def on_change(self, ch: Change, wait: bool = True) -> None:
        """Publish ch ("change" SSE event) and update the search index; wait=False: the index
        follows in the background (a hide or show answers before a large folder is read)."""
        data = ch.to_json()
        self.store.publish(ch)
        try:
            fut = self.pool.submit(self.index.apply_change, data)
        except RuntimeError:  # shut down (the app is closing)
            return
        if wait:
            await asyncio.wrap_future(fut)
        else:
            fut.add_done_callback(_index_done)

    def flush(self, timeout: float | None = None) -> None:
        """Block until the changes published so far are in the search index (tests)."""
        self.pool.submit(lambda: None).result(timeout)


@dataclass
class Services:
    settings: Settings
    guard: PathGuard
    git: GitLink
    ignored: GitIgnored
    store: Store
    hiding: Hiding
    editor: Editor | None
    index: SearchIndex
    repo_prefix: str
    pdf: object  # PdfRenderer or BridgePdfRenderer
    feed: ChangeFeed
    reconciler: Reconciler
    intervals: tuple[float, float, bool]  # backstop_intervals: (directory pass, full pass, remote)
    closing: asyncio.Event  # set on lifespan shutdown: ends this app's SSE streams (root switch)


def build_services(settings: Settings) -> Services:
    guard = PathGuard(settings)
    git = GitLink(settings, guard)  # detected on first use (off: not a repo, no git, --git off)
    ignored = GitIgnored(git.repo, guard)
    store = Store(guard, ignored)
    # the folder's hide rules and git toggle (data dir, never the folder), before the first scan
    hiding = Hiding(settings, guard, ignored, store, lambda: git.repo() is not None)
    # disabled (data dir overlaps): dotfiles show, since no choice to show them could be saved
    hiding.install(load_prefs(settings) if hiding.enabled else HidingPrefs(hide_dot=False))
    store.hiding = hiding  # refresh_ignored also refreshes what git tracks in ignore-list folders
    editor = Editor(settings, guard, store) if settings.allow_edit else None
    index = SearchIndex(store, settings.search_max_bytes, index_dir=search_index_dir(settings),
                        max_files=settings.search_max_files, max_total_bytes=settings.search_max_total_bytes)
    repo_prefix = find_repo_prefix(settings.root)
    pdf = make_pdf_renderer(settings)
    feed = ChangeFeed(store, index)
    hiding.on_change = feed.on_change
    quick_s, full_s, remote = backstop_intervals(settings)
    reconciler = Reconciler(store, feed.on_change, quick_interval=quick_s, full_interval=full_s,
                            watching=settings.watch, pause_idle=not settings.rescan_when_idle, remote=remote)
    store.bus.on_subscribe = reconciler.client_connected
    return Services(settings, guard, git, ignored, store, hiding, editor, index, repo_prefix, pdf, feed,
                    reconciler, (quick_s, full_s, remote), asyncio.Event())
