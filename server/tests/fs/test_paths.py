"""Path traversal is refused everywhere; outside symlinks are hidden."""

import os

import pytest
from helpers.fs import write
from helpers.server import running

ENDPOINTS = ["/api/file", "/api/content", "/api/text", "/api/raw", "/api/csv"]
BAD = ["../outside.txt", "a/../../outside.txt", "%2e%2e/outside.txt", "a/%2e%2e/%2e%2e/outside.txt",
       "/etc/passwd", "evil%00.txt", "..", ".", "", "link_out.txt", "link_out.csv", "linkdir/x.txt"]


@pytest.fixture
def setup(tmp_path, root):
    write(tmp_path / "outside.txt", "OUTSIDESECRETWORD\n")
    write(tmp_path / "outside.csv", "a,b\nOUTSIDESECRETWORD,2\n")
    write(tmp_path / "outdir" / "x.txt", "OUTSIDESECRETWORD\n")
    write(root / "a" / "inside.txt", "hello inside\n")
    write(root / "data.csv", "a,b\n1,2\n")
    os.symlink(tmp_path / "outside.txt", root / "link_out.txt")
    os.symlink(tmp_path / "outside.csv", root / "link_out.csv")
    os.symlink(tmp_path / "outdir", root / "linkdir")
    os.symlink(root / "a" / "inside.txt", root / "link_in.txt")
    return root


@pytest.mark.parametrize("endpoint", ENDPOINTS)
def test_traversal_refused(setup, endpoint):
    with running(setup) as c:
        for bad in BAD:
            r = c.get(f"{endpoint}?path={bad}")
            assert r.status_code in (400, 403, 404), (endpoint, bad, r.status_code)
            assert b"OUTSIDESECRETWORD" not in r.content
        # missing parameter
        assert c.get(endpoint).status_code == 400


def test_valid_paths_work(setup):
    with running(setup) as c:
        assert c.get("/api/file?path=a/inside.txt").json()["kind"] == "text"
        assert c.get("/api/content?path=a/inside.txt").json()["text"] == "hello inside\n"
        assert c.get("/api/raw?path=a/./inside.txt").content == b"hello inside\n"
        assert c.get("/api/csv?path=data.csv").json()["rows"] == [["1", "2"]]
        # in-root symlink to an in-root file is fine
        assert c.get("/api/content?path=link_in.txt").json()["text"] == "hello inside\n"
        assert c.get("/api/file?path=nope.txt").status_code == 404


def test_outside_symlinks_absent_from_tree_and_search(setup):
    with running(setup) as c:
        tree = c.get("/api/tree").json()
        paths = {f["path"] for f in tree["files"]}
        assert "link_out.txt" not in paths and "link_out.csv" not in paths
        assert not any(p.startswith("linkdir") for p in paths)
        assert "linkdir" not in tree["dirs"]
        assert {"a/inside.txt", "data.csv", "link_in.txt"} <= paths
        res = c.get("/api/search?q=OUTSIDESECRETWORD").json()
        assert res["names"] == [] and res["content"] == []


def test_resolve_modes(tmp_path, root):
    from deltadeck.config import Settings
    from deltadeck.fs.guard import PathGuard
    from deltadeck.fs.relpath import PathError

    write(root / ".env", "S=1\n")
    write(root / "node_modules" / "x.js", "x\n")
    write(root / ".git" / "config", "[core]\n")
    write(root / ".deltadeck-tmp-a", "t\n")
    write(root / ".ldv-tmp-a", "t\n")  # the former name
    write(root / "ok.md", "ok\n")
    guard = PathGuard(Settings.make(str(root), data_dir=str(tmp_path / "d")))

    def status(rel, allow):
        try:
            guard.resolve_file(rel, allow)
            return 200
        except PathError as e:
            return e.status

    assert [status(p, "none") for p in ("ok.md", "node_modules/x.js", ".env")] == [200, 403, 403]
    assert [status(p, "ignored") for p in ("ok.md", "node_modules/x.js", ".env")] == [200, 200, 403]
    assert [status(p, "denied") for p in ("ok.md", "node_modules/x.js", ".env")] == [200, 200, 200]
    for mode in ("none", "ignored", "denied"):
        assert status(".git/config", mode) == 403 and status(".deltadeck-tmp-a", mode) == 403
        assert status(".ldv-tmp-a", mode) == 403
    assert guard.hidden_reason("node_modules/.env") == "deny" and guard.hidden_reason("a/node_modules/b") == "ignore"
    assert guard.hidden_reason("ok.md") is None
    assert [guard.name_reason(n) for n in (".git", ".env", "__pycache__", "ok.md")] == ["always", "deny", "ignore", None]


def test_dotfile_verdicts(tmp_path, root):
    """Names starting with "." are hidden ("dot") while hide_dot is on (the default); never, deny, a
    choice, a user pattern and an ignore entry rank above it; tracked files do not lift it, a show
    choice below does."""
    from deltadeck.config import Settings
    from deltadeck.fs.guard import PathGuard
    from deltadeck.hiding import UserRules, parse_rule

    write(root / ".github" / "workflows" / "ci.yml", "x\n")
    write(root / ".github" / "CODEOWNERS", "x\n")
    write(root / "ok.md", "ok\n")
    guard = PathGuard(Settings.make(str(root), data_dir=str(tmp_path / "d")))

    def kr(rel, **kw):
        v = guard.verdict(rel, **kw)
        return v.kind, v.reason

    assert kr(".github") == ("hidden", "dot") and kr(".github/workflows/ci.yml") == ("hidden", "dot")
    assert kr("src/.eslintrc") == ("hidden", "dot") and kr("ok.md") == ("visible", None)
    assert kr(".env") == ("hidden", "deny") and kr(".github/.env") == ("hidden", "deny")
    assert kr(".venv") == ("hidden", "ignore") and kr(".DS_Store") == ("hidden", "ignore")
    assert kr(".git") == ("never", None)
    assert guard.hidden_reason(".github") == "dot"
    # opened, a dotfile is not refused like an ignore-list file
    assert guard.resolve_file(".github/workflows/ci.yml")[0].rel == ".github/workflows/ci.yml"
    # tracked does not lift it (tracked_keep lifts built-in ignore entries only)
    guard.set_keep({".github", ".github/workflows", ".github/workflows/ci.yml"})
    assert kr(".github/workflows/ci.yml") == ("hidden", "dot")
    # a show choice keeps the folders above it; the rest stays hidden
    guard.set_rules(show=[".github/workflows/ci.yml"])
    assert kr(".github") == ("partial", "dot") and kr(".github/workflows") == ("partial", "dot")
    assert guard.verdict(".github/workflows/ci.yml").choice == "show"
    assert kr(".github/CODEOWNERS") == ("hidden", "dot")
    # a user pattern ranks above it
    guard.set_rules(UserRules([parse_rule(".github")]))
    assert kr(".github") == ("hidden", "user")
    # hide_dot off: visible
    guard.set_rules(dot=False)
    assert kr(".github/workflows/ci.yml") == ("visible", None) and kr(".env") == ("hidden", "deny")
    assert kr(".venv") == ("hidden", "ignore")


def test_dotfiles_tree_and_hide_dot_off(tmp_path, root):
    from deltadeck.config import Settings
    from deltadeck.fs.guard import PathGuard
    from deltadeck.store import Store

    write(root / ".config" / "deep" / "a.md", "a\n")
    write(root / "src" / ".prettierrc", "{}\n")
    write(root / "src" / "m.py", "m\n")
    guard = PathGuard(Settings.make(str(root), data_dir=str(tmp_path / "d")))
    store = Store(guard)
    store.full_scan()
    assert set(store.entries) == {"src/m.py"} and set(store.dirs) == {"src"}  # .config never walked
    assert {p: h.reason for p, h in store.hidden.items()} == {".config": "dot", "src/.prettierrc": "dot"}
    guard.set_rules(dot=False)
    store.full_scan()
    assert set(store.entries) == {"src/m.py", "src/.prettierrc", ".config/deep/a.md"} and store.hidden == {}
