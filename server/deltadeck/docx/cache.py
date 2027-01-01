"""Cached conversions: files by (real path, mtime, size), git blobs by object id. One foreground
and one background conversion at a time, each behind its own lock."""

from __future__ import annotations

import collections
import os
import threading
import typing

from ..core.units import MB
from . import limits
from .convert import convert_docx
from .result import DocxError, DocxResult

_cache: collections.OrderedDict[tuple, DocxResult] = collections.OrderedDict()
_cache_lock = threading.Lock()
# At most one foreground conversion (a request: the viewer, the change history, git's HEAD copy)
# and one background conversion (search indexing) run at a time: that bounds memory and CPU, and
# indexing a folder full of documents never makes the user's document wait.
_convert_lock = threading.Lock()
_background_lock = threading.Lock()
# Foreground HTML requests waiting for (or running) a conversion, per cache key: a markdown-only
# request that gets the lock first converts with the HTML then, so the viewer and the change
# tracker opening the same document share one conversion (guarded by _cache_lock).
_html_waiting: collections.Counter[tuple] = collections.Counter()


def cache_clear() -> None:
    with _cache_lock:
        _cache.clear()


def _cache_get(key: tuple, need_html: bool) -> DocxResult | None:
    with _cache_lock:
        r = _cache.get(key)
        if r is None or (need_html and r.html is None):
            return None
        _cache.move_to_end(key)
        return r


def _cache_put(key: tuple, r: DocxResult, *, recent: bool = True) -> None:
    """recent=False (indexing) stores the result as the least recently used entry, so it only
    fills spare room and never pushes out the documents the user has looked at - unless an
    older version of the same file is cached, which it then replaces as usual."""
    with _cache_lock:
        if r.nbytes() > limits.CACHE_BYTES // 2:
            return
        if not recent and any(k[:2] == key[:2] for k in _cache):
            recent = True
        _cache[key] = r
        _cache.move_to_end(key, last=recent)
        while len(_cache) > limits.CACHE_ENTRIES or sum(v.nbytes() for v in _cache.values()) > limits.CACHE_BYTES:
            _cache.popitem(last=False)


def _locked(background: bool, wait: float | None = None):
    """The conversion lock of the caller: a request waits BUSY_TIMEOUT (or `wait`) at most, then
    gets 503 (it must not hold a worker thread for minutes); the indexer simply waits its turn."""
    if background:
        _background_lock.acquire()
        return _background_lock
    if not _convert_lock.acquire(timeout=limits.BUSY_TIMEOUT if wait is None else max(0.0, wait)):
        raise DocxError(503, "busy converting another document, try again")
    return _convert_lock


def convert_cached(real: str, *, images: bool = True, st: os.stat_result | None = None,
                   background: bool = False, wait: float | None = None,
                   recent: bool | None = None) -> DocxResult:
    """convert_docx(real) cached by (real path, mtime, size). A markdown-only result (images=False)
    is upgraded when HTML is asked for later; one asked for while an HTML request waits for the
    lock converts with the HTML straight away (one conversion for both). background=True (search indexing) uses the
    background lock, the lower XML limit and does not push other documents out of the cache.
    wait: how long a foreground caller waits for a running conversion (default BUSY_TIMEOUT; 0:
    only a cached result, else 503); recent=False caches like indexing does (search snippets)."""
    st = st or os.stat(real)
    if st.st_size > limits.DOCX_MAX:
        raise DocxError(413, f"document larger than {limits.DOCX_MAX // MB} MB")
    key = ("file", real, st.st_mtime_ns, st.st_size)
    r = _cache_get(key, images)
    if r is not None:
        return r
    if wait is not None and wait <= 0:  # cache only
        raise DocxError(503, "busy converting another document, try again")
    waiting = images and not background
    if waiting:
        with _cache_lock:
            _html_waiting[key] += 1
    try:
        lock = _locked(background, wait)
        try:
            r = _cache_get(key, images)
            if r is not None:
                return r
            if not background and not images:
                with _cache_lock:
                    images = _html_waiting[key] > 0
            r = convert_docx(real, images=images, xml_total_max=limits.XML_TOTAL_BACKGROUND_MAX if background else None)
            after = os.stat(real)
            if (after.st_mtime_ns, after.st_size) == key[2:]:  # not changed while reading
                _cache_put(key, r, recent=not background if recent is None else recent)
            return r
        finally:
            lock.release()
    finally:
        if waiting:
            with _cache_lock:
                _html_waiting[key] -= 1
                if _html_waiting[key] <= 0:
                    del _html_waiting[key]


def convert_blob_cached(oid: str, read: typing.Callable[[], bytes]) -> DocxResult:
    """The markdown-only conversion of a .docx held elsewhere (a git blob), cached by its object
    id and run under the same foreground lock as convert_cached. `read` is called on a miss."""
    key = ("git", oid)
    r = _cache_get(key, False)
    if r is not None:
        return r
    lock = _locked(False)
    try:
        r = _cache_get(key, False)
        if r is not None:
            return r
        r = convert_docx(read(), images=False)
        _cache_put(key, r)
        return r
    finally:
        lock.release()
