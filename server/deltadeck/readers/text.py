"""Large-file-safe text: line-snapped chunks (/api/text) and the whole file (/api/content)."""

from __future__ import annotations

from ..core.units import KB, MB

CONTENT_MAX = 2 * MB  # /api/content limit
SMALL_TEXT = 256 * KB  # whole file in one segment at or below this
HEAD_TAIL = 128 * KB
CHUNK_MAX = 1 * MB  # hard server-side cap on any requested length
LINE_WINDOW = 256 * KB
_BLOCK = 1 * MB
_UTF8_CONT_MASK = 0xC0  # a UTF-8 continuation byte is 0b10xxxxxx
_UTF8_CONT = 0x80


def _utf8_forward(data: bytes, i: int) -> int:
    while i < len(data) and (data[i] & _UTF8_CONT_MASK) == _UTF8_CONT:
        i += 1
    return i


def _utf8_back(data: bytes, i: int) -> int:
    while i > 0 and i < len(data) and (data[i] & _UTF8_CONT_MASK) == _UTF8_CONT:
        i -= 1
    return i


def count_newlines(f, end: int) -> int:
    f.seek(0)
    n = 0
    pos = 0
    while pos < end:
        block = f.read(min(_BLOCK, end - pos))
        if not block:
            break
        n += block.count(b"\n")
        pos += len(block)
    return n


def offset_of_line(f, line: int, size: int) -> int:
    """Byte offset of the start of 1-based line `line` (clamped to the last line)."""
    if line <= 1:
        return 0
    f.seek(0)
    need = line - 1
    pos = 0
    last_start = 0
    while pos < size:
        block = f.read(_BLOCK)
        if not block:
            break
        i = -1
        while True:
            i = block.find(b"\n", i + 1)
            if i == -1:
                break
            need -= 1
            start = pos + i + 1
            if start < size:
                last_start = start
            if need == 0:
                return min(start, size)
        pos += len(block)
    return last_start


def read_segment(f, size: int, start: int, length: int) -> dict:
    """Read [start, start+length) snapped to line boundaries, never splitting UTF-8."""
    start = max(0, min(int(start), size))
    length = max(0, min(int(length), CHUNK_MAX))
    end = min(size, start + length)
    # read one extra byte before start so we know whether start is already at a line start
    lead = 1 if start > 0 else 0
    f.seek(start - lead)
    data = f.read(end - start + lead)
    base = start - lead
    s = lead
    e = len(data)
    if start > 0 and data[0:1] != b"\n":
        nl = data.find(b"\n", s, e)
        if nl != -1:
            s = nl + 1
        else:
            s = _utf8_forward(data, s)  # one giant line: fall back to a UTF-8 boundary
    if end < size:
        nl = data.rfind(b"\n", s, e)
        if nl != -1:
            e = nl + 1
        else:
            e = max(_utf8_back(data, e), s)
    seg_start, seg_end = base + s, base + e
    return {
        "start": seg_start,
        "end": seg_end,
        "start_line": count_newlines(f, seg_start) + 1,
        "text": data[s:e].decode("utf-8", errors="replace"),
    }


def _gaps(size: int, segments: list[dict]) -> list[dict]:
    gaps, pos = [], 0
    for seg in sorted(segments, key=lambda s: s["start"]):
        if seg["start"] > pos:
            gaps.append({"start": pos, "end": seg["start"]})
        pos = max(pos, seg["end"])
    if pos < size:
        gaps.append({"start": pos, "end": size})
    return gaps


def read_content(real: str) -> tuple[bytes, str | None]:
    """The file's bytes and its text as /api/content serves it (UTF-8, invalid bytes replaced).
    text is None if the file is over CONTENT_MAX (the bytes then stop at CONTENT_MAX + 1). Shared
    with seen's commit-by-digest, which only works while both decode the file identically.
    Raises OSError."""
    with open(real, "rb") as f:
        data = f.read(CONTENT_MAX + 1)
    if len(data) > CONTENT_MAX:
        return data, None
    return data, data.decode("utf-8", errors="replace")


def text_chunks(real: str, size: int, start: int | None = None, length: int | None = None,
                line: int | None = None) -> dict:
    with open(real, "rb") as f:
        if line is not None:
            off = offset_of_line(f, max(1, line), size)
            seg = read_segment(f, size, max(0, off - LINE_WINDOW // 2), LINE_WINDOW)
            if not (seg["start"] <= off < seg["end"] or off >= size):  # extremely long line: start at it
                seg = read_segment(f, size, off, LINE_WINDOW)
            segments = [seg]
        elif start is not None:
            segments = [read_segment(f, size, start, HEAD_TAIL if length is None else length)]
        elif size <= SMALL_TEXT:
            segments = [read_segment(f, size, 0, size)]
        else:
            head = read_segment(f, size, 0, HEAD_TAIL)
            tail = read_segment(f, size, size - HEAD_TAIL, HEAD_TAIL)
            segments = [head, tail] if tail["start"] > head["end"] else [read_segment(f, size, 0, CHUNK_MAX)]
    return {"size": size, "segments": segments, "gaps": _gaps(size, segments)}
