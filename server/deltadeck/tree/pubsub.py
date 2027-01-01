"""The live-update streams of one tree (Broadcaster): one bounded queue per /api/events client.
Every method runs on the event loop thread."""

from __future__ import annotations

import asyncio
import contextlib

STREAM_CLOSED = ("__closed__", None)  # queued by close_streams: the SSE generator ends
STREAM_QUEUE_MAX = 256  # a client this far behind loses its oldest queued event for each new one


class Broadcaster:
    def __init__(self):
        self._subscribers: set[asyncio.Queue] = set()
        self.on_subscribe = None  # callable: a live-update stream opened (the reconciler resumes)

    def subscribe(self) -> asyncio.Queue:
        q: asyncio.Queue = asyncio.Queue(maxsize=STREAM_QUEUE_MAX)
        self._subscribers.add(q)
        if self.on_subscribe is not None:
            self.on_subscribe()
        return q

    def unsubscribe(self, q: asyncio.Queue) -> None:
        self._subscribers.discard(q)

    def subscriber_count(self) -> int:
        return len(self._subscribers)

    def put(self, data) -> None:
        """Queue data on every stream, dropping a full stream's oldest item first."""
        for q in list(self._subscribers):
            if q.full():
                with contextlib.suppress(asyncio.QueueEmpty):
                    q.get_nowait()
            q.put_nowait(data)
