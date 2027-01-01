"""Hiding rule syntax (parse_rule, exact-path escaping) and UserRules matching."""

import pytest
from deltadeck.hiding import RuleError, UserRules, parse_rule
from deltadeck.hiding import _escape_path as escape_path


def test_parse_rule_kinds_and_normalisation():
    r = parse_rule("  *.log ")
    assert (r.text, r.kind, r.parts) == ("*.log", "name", ("*.log",))
    assert parse_rule("fixtures/").kind == "name" and parse_rule("fixtures/").text == "fixtures"
    r = parse_rule("./docs/old/")
    assert (r.text, r.kind, r.parts) == ("docs/old", "anchored", ("docs", "old"))
    r = parse_rule("/Docs/OLD")
    assert (r.text, r.kind, r.parts) == ("/Docs/OLD", "anchored", ("docs", "old"))
    assert parse_rule("Ｄｏｃｓ").parts == ("docs",)  # NFKC + casefold
    assert parse_rule("packages/*/dist").parts == ("packages", "*", "dist")


@pytest.mark.parametrize("bad", ["", "   ", "/", "*", "/*", "*/", "./*", "a\0b", "a\\b", "a\x01b", "a\nb",
                                 ".", "..", "/a/../b", "a//b", "./", "x" * 513, "!keep", "a/**/b", 3, None])
def test_parse_rule_rejects(bad):
    with pytest.raises(RuleError):
        parse_rule(bad)


def test_escape_path_round_trip():
    rule = parse_rule(escape_path("notes/a[1]*?.md"))
    assert rule.text == "/notes/a[[]1][*][?].md"
    u = UserRules([rule])
    assert u.covers("notes/a[1]*?.md") == rule.text
    assert u.covers("NOTES/A[1]*?.MD") == rule.text  # folded like every name rule
    assert u.covers("notes/a1x.md") is None and u.covers("notes/a[1]xy.md") is None
    assert u.literal == {"notes/a[1]*?.md": rule.text}  # escaped names are plain lookups


def test_escape_path_keeps_trailing_whitespace():
    rule = parse_rule(escape_path("notes "))  # parse_rule strips typed rules; the space is bracketed
    assert rule.text == "/notes[ ]"
    u = UserRules([rule])
    assert u.covers("notes ") == rule.text and u.covers("notes") is None
    assert u.literal == {"notes ": rule.text}


def test_user_rules_matching():
    u = UserRules([parse_rule(t) for t in ("*.log", "/docs/old", "packages/*/dist", "fixtures")])
    assert u.covers("x.log") == "*.log" and u.covers("a/b/c.LOG") == "*.log"
    assert u.covers("docs/old") == "/docs/old" and u.covers("docs/old/a/b.md") == "/docs/old"
    assert u.covers("docs/older") is None and u.covers("x/docs/old") is None
    assert u.covers("packages/web/dist/a.js") == "packages/*/dist"
    assert u.covers("packages/dist") is None and u.covers("packages/a/b/dist") is None
    assert u.covers("a/fixtures/x.md") == "fixtures" and u.covers("fixtures") == "fixtures"
    assert u.rule_for("fixtures/x.md") is None and u.rule_for("fixtures") == "fixtures"
    # the topmost rule wins
    assert UserRules([parse_rule("old"), parse_rule("/docs")]).covers("docs/old/x") == "/docs"
    assert UserRules().empty() and UserRules().covers("a") is None
