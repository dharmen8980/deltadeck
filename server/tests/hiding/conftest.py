"""Fixtures for the per-folder hidden-file tests: a sample tree, a folder-switching client open on
it, and git repositories with ignored and vendored files. The user's own git excludes stay out."""

import pytest
from helpers.fs import write
from helpers.git import g
from helpers.roots import canon, outer
from helpers.server import wait_until


@pytest.fixture(autouse=True)
def _no_user_excludes(tmp_path, monkeypatch):
    """The viewer's git calls see HOME: keep the user's own global ignore file out of the tests."""
    home = tmp_path / "home"
    home.mkdir()
    monkeypatch.setenv("HOME", str(home))


@pytest.fixture
def tree(root):
    write(root / "a.md", "# A zqvisibleword\n")
    write(root / "docs" / "keep.md", "keep\n")
    write(root / "docs" / "old" / "x.md", "zqoldword\n")
    write(root / "docs" / "old" / "sub" / "y.py", "def zqoldname():\n    pass\n")
    write(root / "x.log", "zqlogword\n")
    write(root / "sub" / "y.log", "y\n")
    write(root / "venv" / "out.js", "zqbuildword\n")
    write(root / "node_modules" / "p.js", "p\n")
    write(root / ".env", "SECRET=1\n")
    return root


@pytest.fixture
def c(tmp_path, tree):
    with outer(tree, tmp_path / "data") as client:
        client.root = canon(tree)
        wait_until(lambda: not client.sw.app.state.index.indexing, timeout=10)
        yield client


@pytest.fixture
def repo(tmp_path):
    r = tmp_path / "repo"
    r.mkdir()
    g(r, "init", "-q", "-b", "main")
    write(r / ".gitignore", "plans/\nCLAUDE.local.md\n")
    write(r / "a.md", "a\n")
    g(r, "add", "-A")
    g(r, "commit", "-q", "-m", "first")
    write(r / "plans" / "p.md", "zqplanword\n")
    write(r / "CLAUDE.local.md", "local\n")
    write(r / ".claude" / "settings.json", "{}\n")
    write(r / "draft.md", "untracked\n")
    return r


@pytest.fixture
def app_repo(tmp_path):
    """desktop/venv holds committed files next to untracked ones (a vendored virtualenv)."""
    r = tmp_path / "app"
    r.mkdir()
    g(r, "init", "-q", "-b", "main")
    write(r / "a.md", "a\n")
    write(r / "desktop" / "venv" / "icon.icns", "icns\n")
    write(r / "desktop" / "venv" / "entitlements.plist", "<plist>zqentword</plist>\n")
    g(r, "add", "-A")
    g(r, "commit", "-q", "-m", "first")
    write(r / "desktop" / "venv" / "pyinstaller" / "x.toc", "zqtocword\n")
    write(r / "node_modules" / "a" / "b" / "c.js", "zqdistword\n")
    return r


@pytest.fixture
def ignored_repo(tmp_path):
    """Ignored folders and files (gen/, *.log, objs/*.o), a tracked ignored file, node_modules and
    .env next to visible files."""
    r = tmp_path / "repo"
    r.mkdir()
    g(r, "init", "-q", "-b", "main")
    write(r / ".gitignore", "gen/\n*.log\nobjs/*.o\n")
    write(r / "a.md", "# A zqvisibleword\n")
    write(r / "keep.log", "tracked although ignored\n")
    g(r, "add", "-A")
    g(r, "add", "-f", "keep.log")
    g(r, "commit", "-q", "-m", "first")
    write(r / "gen" / "gen.md", "zqignoredword\n")
    write(r / "gen" / "deep" / "x.py", "def zqignoredname():\n    pass\n")
    write(r / "a.log", "log zqignoredword\n")
    write(r / "objs" / "m.o", "obj\n")
    write(r / "objs" / "m.c", "int main;\n")
    write(r / "node_modules" / "pkg" / "index.js", "zqnodeword\n")
    write(r / "node_modules" / "x.js", "x\n")
    write(r / "node_modules" / ".env", "NODE=1\n")
    write(r / ".env", "SECRET=zqsecretvalue\n")
    write(r / ".deltadeck-tmp-x", "tmp\n")
    return r

