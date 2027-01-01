"""Search indexes over a scanned store: build one, query paths, rescan, and touch a file."""

import os

from deltadeck.search import SearchIndex

from helpers.store import make_store

MB = 1024 * 1024


def make_index(root, index_dir, *, store=None, build=True, **kw):
    store = store or make_store(root)
    idx = SearchIndex(store, kw.pop("max_bytes", MB), index_dir=None if index_dir is None else str(index_dir), **kw)
    if build:
        idx.build()
    return idx


def paths(idx, q, **kw):
    return [h["path"] for h in idx.search(q, **kw)["content"]]


def rescan(idx):
    ch = idx.store.full_scan()
    if ch is not None:
        idx.apply_change(ch.to_json())
    idx.flush()  # a re-plan runs in the background: wait for it
    return ch


def bump(path, text):
    """Rewrite with a different size or mtime so the store sees a change."""
    st = os.stat(path)
    path.write_text(text)
    os.utime(path, ns=(st.st_atime_ns, st.st_mtime_ns + 1_000_000_000))
