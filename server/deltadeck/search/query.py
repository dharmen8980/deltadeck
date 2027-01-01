"""Query parsing and snippet lines (deltadeck.search): FTS5 match strings, needles, the type and
folder filters, and the ranked matching lines of a hit."""

from __future__ import annotations

import re

from .constants import LINE_CHARS, MAX_LINES
from .fold import HAS_MARK, fold_diacritics, loose, needle_pattern

_SUBTOKEN = re.compile(r"[^\W_]+", re.UNICODE)


def build_match_query(q: str) -> str | None:
    """Turn user input into a safe FTS5 query: quoted terms ANDed, last one a prefix."""
    terms = [t for t in q.split() if t]
    if not terms:
        return None
    parts = ['"' + t.replace('"', '""') + '"' for t in terms]
    parts[-1] += "*"
    return " AND ".join(parts)


def needles_for(q: str) -> list[str]:
    out: set[str] = set()
    for t in q.split():
        t = t.strip()
        if t:
            out.add(t.lower())
            out.update(s.lower() for s in _SUBTOKEN.findall(t))
    return sorted(out, key=len, reverse=True)


def types_filter(types: str | None) -> set[str] | None:
    if not types:
        return None
    out = set()
    for t in types.split(","):
        t = t.strip().lower().lstrip(".")
        if t:
            out.add("" if t == "(none)" else t)
    return out or None


def folder_ok(path: str, folder: str) -> bool:
    folder = folder.strip("/")
    return not folder or path == folder or path.startswith(folder + "/")


def merge_ranges(spans: list[tuple[int, int]]) -> list[list[int]]:
    out: list[list[int]] = []
    for s, e in sorted(spans):
        if out and s <= out[-1][1]:
            out[-1][1] = max(out[-1][1], e)
        else:
            out.append([s, e])
    return out


def match_lines(body: str, needles: list[str], terms: list[str] | None = None) -> tuple[list[dict], int]:
    """Up to MAX_LINES matching lines (1-based line, byte offset of line start) and the total
    number of matching lines.

    Lines are ranked so that the ones the user most likely wants come first: the whole query
    as a phrase, then the number of distinct query terms present, then whole-word/prefix hits,
    then document order. Matching ignores case and Latin diacritics, like the index."""
    if not needles:
        return [], 0
    plain = body.isascii()  # then only the unaccented letters can match: plain needles (fast)
    marks = not plain and bool(HAS_MARK.search(body))
    alts = (dict.fromkeys(re.escape(fold_diacritics(n)) for n in needles) if plain
            else (needle_pattern(n, marks) for n in needles))
    pat = re.compile("|".join(alts), re.IGNORECASE)
    terms = [loose(t) for t in (terms or needles) if t]
    phrase = " ".join(terms) if len(terms) > 1 else None
    word_pats = [re.compile(r"(?<![^\W_])" + re.escape(t) + ("" if i == len(terms) - 1 else r"(?![^\W_])"),
                            re.IGNORECASE) for i, t in enumerate(terms)]
    n = len(body)
    cands: list[tuple[tuple, int, int, int]] = []  # (rank, ls, le, line_no)
    count = 0
    pos = 0
    line_no = 1
    counted_to = 0
    while pos <= n:
        m = pat.search(body, pos)
        if not m:
            break
        ls = body.rfind("\n", 0, m.start()) + 1
        le = body.find("\n", m.start())
        if le == -1:
            le = n
        count += 1
        line_no += body.count("\n", counted_to, ls)
        counted_to = ls
        low = body[ls:le].lower() if plain else loose(body[ls:le])
        distinct = sum(1 for t in terms if t in low)
        words = sum(1 for wp in word_pats if wp.search(low))
        rank = (1 if phrase and phrase in low else 0, distinct, words)
        cands.append((rank, ls, le, line_no))
        pos = le + 1
    # best first; ties keep document order (sort is stable)
    best = sorted(cands, key=lambda c: c[0], reverse=True)[:MAX_LINES]
    results: list[dict] = []
    for _rank, ls, le, ln in best:
        line = body[ls:le].rstrip("\r")
        spans = [(x.start(), x.end()) for x in pat.finditer(line)]
        start = 0
        if len(line) > LINE_CHARS and spans and spans[0][1] > LINE_CHARS:
            start = max(0, spans[0][0] - LINE_CHARS // 3)
        text = line[start:start + LINE_CHARS]
        ranges = [(max(s - start, 0), min(e - start, len(text)))
                  for s, e in spans if e > start and s < start + len(text)]
        results.append({"line": ln, "offset": len(body[:ls].encode("utf-8")), "text": text,
                        "ranges": merge_ranges(ranges)})
    return results, count
