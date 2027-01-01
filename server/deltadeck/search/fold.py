"""Diacritic folding, like the FTS5 tokenizer's remove_diacritics (deltadeck.search snippets)."""

from __future__ import annotations

import re
import unicodedata

_MARKS = "̀-ͯ"  # combining diacritical marks (NFD text): the tokenizer drops them
HAS_MARK = re.compile(f"[{_MARKS}]")
_fold_table: dict[int, str] | None = None
_variants: dict[str, str] = {}  # ASCII base letter -> every Latin letter that folds to it


def _fold_tables() -> dict[int, str]:
    global _fold_table
    if _fold_table is None:
        table: dict[int, str] = {}
        groups: dict[str, set[str]] = {}
        for cp in (*range(0xC0, 0x250), *range(0x1E00, 0x1F00)):
            ch = chr(cp)
            base = "".join(c for c in unicodedata.normalize("NFD", ch) if not unicodedata.combining(c))
            if len(base) == 1 and base != ch and base.isascii() and base.isalpha():
                table[cp] = base
                groups.setdefault(base.lower(), set()).update((ch, ch.lower(), ch.upper()))
        for b, chars in groups.items():
            _variants[b] = "".join(sorted({c for c in chars if len(c) == 1} | {b, b.upper()}))
        _fold_table = table
    return _fold_table


def fold_diacritics(s: str) -> str:
    """Lower case without Latin diacritics, same length as `s` (combining marks are kept)."""
    return s.translate(_fold_tables()).lower()


def loose(s: str) -> str:
    """Lower case without diacritics (any length): for comparing lines with query terms."""
    return s.lower() if s.isascii() else HAS_MARK.sub("", unicodedata.normalize("NFD", s)).lower()


def needle_pattern(needle: str, marks: bool) -> str:
    """A regex for `needle` that, like FTS5's remove_diacritics, ignores Latin accents (and, in
    NFD text, the combining marks after each letter). Used with re.IGNORECASE."""
    _fold_tables()
    out = []
    for ch in needle:
        b = fold_diacritics(ch)
        alts = _variants.get(b)
        out.append(f"[{re.escape(alts)}]" if alts else re.escape(ch))
        if marks:
            out.append(f"[{_MARKS}]*")
    return "".join(out)
