"""The names tables of the search index (`words`, `uses`, `file_words`): the identifiers of code
files (deltadeck.fs.names), for editor completion. A use key is word id * 2 + is definition; each
file keeps its keys packed (`pack`), so removing it seeks its rows instead of a second index."""

from __future__ import annotations

_LOW7 = 0x7F  # varint payload bits
_MORE = 0x80  # varint continuation bit


def pack(keys) -> bytes:
    """Distinct non-negative ints, sorted and delta-coded as varints (about 2 bytes each)."""
    out, prev = bytearray(), 0
    for k in sorted(keys):
        d, prev = k - prev, k
        while d > _LOW7:
            out.append(d & _LOW7 | _MORE)
            d >>= 7
        out.append(d)
    return bytes(out)


def unpack(data: bytes) -> list[int]:
    keys, cur, d, shift = [], 0, 0, 0
    for b in data:
        d |= (b & _LOW7) << shift
        if b & _MORE:
            shift += 7
        else:
            cur += d
            keys.append(cur)
            d = shift = 0
    return keys


def insert_names(db, file_id: int, names) -> None:
    keys = []
    for name, isdef, _ in names:
        r = db.execute("SELECT id FROM words WHERE name = ? AND name = ? COLLATE BINARY", (name, name)).fetchone()
        keys.append((r[0] if r else db.execute("INSERT INTO words(name) VALUES (?)", (name,)).lastrowid) * 2 + isdef)
    db.executemany("INSERT INTO uses VALUES (?, ?, ?, ?)",
                   ((k >> 1, k & 1, file_id, n) for k, (*_, n) in zip(keys, names)))
    db.execute("INSERT INTO file_words VALUES (?, ?)", (file_id, pack(keys)))


def delete_names(db, file_id: int) -> None:
    r = db.execute("SELECT ids FROM file_words WHERE file_id = ?", (file_id,)).fetchone()
    if r is None:
        return
    keys = unpack(r[0])
    db.executemany("DELETE FROM uses WHERE word_id = ? AND def = ? AND file_id = ?",
                   ((k >> 1, k & 1, file_id) for k in keys))
    # names no other file uses go too
    db.executemany("DELETE FROM words WHERE id = ?1 AND NOT EXISTS (SELECT 1 FROM uses WHERE word_id = ?1)",
                   ((w,) for w in {k >> 1 for k in keys}))
    db.execute("DELETE FROM file_words WHERE file_id = ?", (file_id,))
