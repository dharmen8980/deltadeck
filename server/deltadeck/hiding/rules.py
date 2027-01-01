"""Hide patterns: parsing (parse_rule) and the compiled rules of one folder (UserRules).

Rules are gitignore-like, without negation or "**": a rule with no "/" is a name glob tested on
every path component ("*.log", "fixtures"); a rule with a leading or inner "/" is anchored to the
root and matched component by component ("/docs/old", "packages/*/dist"). A match hides that path
and everything below it. Matching folds case and Unicode (fs.pathnames.fold), like the deny and
ignore lists.

This module imports only fs.pathnames (which imports only core), never the guard side of fs:
fs/guard.py imports UserRules and EMPTY_RULES from here."""

from __future__ import annotations

import fnmatch
import re
import unicodedata
from dataclasses import dataclass

from ..fs.pathnames import fold
from .limits import MAX_RULE_LEN

_MAGIC = re.compile(r"[*?\[]")
_ESCAPED = re.compile(r"\[([\[*?\s])\]")  # escape_path's literal "[", "*", "?" (and trailing whitespace)


class RuleError(ValueError):
    pass


@dataclass(frozen=True)
class Rule:
    text: str  # normalised spelling (as stored and shown)
    kind: str  # "name" | "anchored"
    parts: tuple[str, ...]  # folded components (one for a name glob)


def parse_rule(raw: object) -> Rule:
    if not isinstance(raw, str):
        raise RuleError("a rule must be a string")
    if len(raw) > MAX_RULE_LEN:
        raise RuleError(f"a rule is at most {MAX_RULE_LEN} characters")
    if "\0" in raw or "\\" in raw or any(unicodedata.category(c) == "Cc" for c in raw):
        raise RuleError("a rule must not contain NUL, backslash or control characters")
    text = raw.strip().removeprefix("./")
    if text.endswith("/") and text != "/":
        text = text[:-1]
    if not text:
        raise RuleError("a rule must not be empty")
    if text == "/":
        raise RuleError("a rule cannot hide the folder itself")
    if text.startswith("!"):
        raise RuleError("'!' (negation) is not supported")
    anchored = "/" in text
    parts = text.removeprefix("/").split("/")
    if any(p in ("", ".", "..") for p in parts):
        raise RuleError("a rule must not have empty, '.' or '..' parts")
    if any(p == "**" for p in parts):
        raise RuleError("'**' is not supported; use a name rule (no '/') to match at any depth")
    if parts == ["*"]:
        raise RuleError("this rule would hide everything")
    return Rule(text, "anchored" if anchored else "name", tuple(fold(p) for p in parts))


def _escape(name: str) -> str:
    return "".join(f"[{c}]" if c in "[*?" else c for c in name)


def escape_path(rel: str) -> str:
    """The anchored rule that hid exactly this root-relative path in v1 (fnmatch specials escaped;
    trailing whitespace bracketed so parse_rule's strip keeps it). Tests write v1 files with it."""
    text = "/" + "/".join(_escape(c) for c in rel.split("/"))
    body = text.rstrip()
    return body + "".join(f"[{c}]" for c in text[len(body):])


def literal_part(part: str) -> str | None:
    """part as a plain name if it has no glob (escape_path's "[[]", "[*]", "[?]" count as literal)."""
    plain = _ESCAPED.sub("", part)
    return _ESCAPED.sub(r"\1", part) if not _MAGIC.search(plain) else None


def _fold_parts(rel: str) -> list[str]:
    return [fold(c) for c in rel.split("/")]


class UserRules:
    """The compiled user rules of one folder (immutable: PathGuard swaps it whole)."""

    __slots__ = ("globs_by_depth", "literal", "name_rx", "name_src", "rules")

    def __init__(self, rules=()):
        self.rules: tuple[Rule, ...] = tuple(rules)
        names = [r for r in self.rules if r.kind == "name"]
        self.name_rx = re.compile("|".join(f"(?:{fnmatch.translate(r.parts[0])})" for r in names)) if names else None
        self.name_src = [(re.compile(fnmatch.translate(r.parts[0])), r.text) for r in names]
        self.literal: dict[str, str] = {}
        self.globs_by_depth: dict[int, list[tuple[tuple, str]]] = {}
        for r in self.rules:
            if r.kind != "anchored":
                continue
            lits = [literal_part(p) for p in r.parts]
            if all(x is not None for x in lits):
                self.literal.setdefault("/".join(lits), r.text)
            else:
                rxs = tuple(re.compile(fnmatch.translate(p)) for p in r.parts)
                self.globs_by_depth.setdefault(len(r.parts), []).append((rxs, r.text))

    def empty(self) -> bool:
        return not self.rules

    def match_at(self, parts) -> str | None:
        """The rule that hides this path prefix itself (folded components), or None."""
        last = parts[-1]
        if self.name_rx is not None and self.name_rx.match(last):
            for rx, text in self.name_src:
                if rx.match(last):
                    return text
        if self.literal:
            hit = self.literal.get("/".join(parts))
            if hit is not None:
                return hit
        for rxs, text in self.globs_by_depth.get(len(parts), ()):
            if all(rx.match(p) for rx, p in zip(rxs, parts)):
                return text
        return None

    def covers(self, rel: str) -> str | None:
        """The rule that hides rel or one of its ancestors (topmost first), or None."""
        if not self.rules or not rel:
            return None
        parts = _fold_parts(rel)
        for n in range(1, len(parts) + 1):
            hit = self.match_at(parts[:n])
            if hit is not None:
                return hit
        return None

    def rule_for(self, rel: str) -> str | None:
        """The rule that hides rel itself (its ancestors are not tested)."""
        if not self.rules or not rel:
            return None
        return self.match_at(_fold_parts(rel))


EMPTY_RULES = UserRules()


def is_dot_path(rel: str) -> bool:
    """Some component of rel starts with "." (hide_dot hides it or a folder above it)."""
    return rel[:1] == "." or "/." in rel
