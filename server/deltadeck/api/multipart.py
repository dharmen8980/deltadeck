"""The upload parser: Starlette's streaming multipart parser with a per-file byte limit."""

from __future__ import annotations

from starlette.formparsers import MultiPartParser


class UploadTooLarge(Exception):
    pass


class LimitedMultiPart(MultiPartParser):
    """Starlette's streaming parser with a per-file byte limit enforced while the data arrives
    (parts are spooled in memory / the system temp dir, never inside the root)."""

    def __init__(self, *a, file_limit: int, **kw):
        super().__init__(*a, **kw)
        self.file_limit = file_limit
        self._file_bytes = 0

    def on_part_begin(self) -> None:
        super().on_part_begin()
        self._file_bytes = 0

    def on_part_data(self, data: bytes, start: int, end: int) -> None:
        if self._current_part.file is not None:
            self._file_bytes += end - start
            if self._file_bytes > self.file_limit:
                raise UploadTooLarge()
        super().on_part_data(data, start, end)
