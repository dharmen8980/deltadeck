"""The store's topmost hidden items and /api/hidden: the listing, inherited reasons and choices,
revealing denied files on request, and editing refused for hidden files."""

import pytest
from deltadeck.config import settings_from_args
from deltadeck.hiding import listing as listing_mod
from helpers.fs import write
from helpers.git import GIT
from helpers.hiding import write_hiding
from helpers.hiding_api import tree_of
from helpers.server import running

pytestmark = pytest.mark.skipif(GIT is None, reason="git (2.32+) not available")


def test_hidden_listing(ignored_repo, monkeypatch):
    with running(ignored_repo, hide_git=True) as c:
        r = c.get("/api/hidden?path=node_modules").json()
        assert r["path"] == "node_modules" and r["reason"] == "ignore" and r["truncated"] is False
        ents = {e["name"]: e for e in r["entries"]}
        assert [e["name"] for e in r["entries"]] == ["pkg", ".env", "x.js"]
        assert ents["pkg"] == {"path": "node_modules/pkg", "name": "pkg", "dir": True, "reason": "ignore"}  # inherited
        assert ents[".env"]["reason"] == "deny" and ents["x.js"]["size"] == 2 and "mtime" in ents["x.js"]
        r = c.get("/api/hidden?path=gen").json()
        assert r["reason"] == "git" and {e["name"]: e["reason"] for e in r["entries"]} == {"deep": "git",
                                                                                          "gen.md": "git"}
        assert c.get("/api/hidden?path=gen/deep").json()["entries"][0]["path"] == "gen/deep/x.py"
        assert c.get("/api/hidden?path=objs").status_code == 400  # visible
        assert c.get("/api/hidden?path=.git").status_code == 403
        assert c.get("/api/hidden?path=nope").status_code == 404
        assert c.get("/api/hidden").status_code == 400
        monkeypatch.setattr(listing_mod, "HIDDEN_LIST_MAX", 2)
        r = c.get("/api/hidden?path=node_modules").json()
        assert r["truncated"] is True and [e["name"] for e in r["entries"]] == ["pkg", ".env"]



def test_hidden_listing_inherited_and_choices(ignored_repo, tmp_path):
    write(ignored_repo / "node_modules" / "__pycache__" / "d.js", "d\n")
    dd = tmp_path / "data"
    write_hiding(ignored_repo, dd, hide_git=True, hide=["gen/gen.md"])
    with running(ignored_repo, data_dir=str(dd), ignore=["*.js"]) as c:
        ents = {e["name"]: e for e in c.get("/api/hidden?path=node_modules").json()["entries"]}
        assert ents["pkg"] == {"path": "node_modules/pkg", "name": "pkg", "dir": True, "reason": "ignore"}
        # an item's own entry is named; one the folder passes down is not
        assert ents["__pycache__"] == {"path": "node_modules/__pycache__", "name": "__pycache__", "dir": True,
                                       "reason": "ignore", "rule": "__pycache__"}
        assert ents["x.js"]["rule"] == "*.js" and ents["x.js"]["extra"] is True
        ents = {e["name"]: e for e in c.get("/api/hidden?path=gen").json()["entries"]}
        assert ents["deep"] == {"path": "gen/deep", "name": "deep", "dir": True, "reason": "git"}
        assert ents["gen.md"]["reason"] == "user" and ents["gen.md"]["choice"] == "hide"

def test_reveal(ignored_repo):
    with running(ignored_repo) as c:
        assert c.get("/api/content?path=.env").status_code == 403
        r = c.get("/api/content?path=.env&reveal=1")
        assert r.status_code == 200 and "zqsecretvalue" in r.json()["text"]
        assert r.headers["cache-control"] == "no-store"
        r = c.get("/api/file?path=.env&reveal=1")
        assert r.json()["hidden"] == "deny" and r.headers["cache-control"] == "no-store"
        assert c.get("/api/text?path=.env&reveal=1").status_code == 200
        assert c.get("/api/content?path=node_modules/.env&reveal=1").status_code == 200
        cross = {"Sec-Fetch-Site": "cross-site"}
        assert c.get("/api/content?path=.env&reveal=1", headers=cross).status_code == 403
        for ep in ("/api/raw", "/api/csv", "/api/docx", "/api/pdf", "/api/xlsx"):
            r = c.get(ep, params={"path": ".env", "reveal": "1"})
            assert r.status_code == 403 and b"zqsecretvalue" not in r.content, ep
        # ignore-list files are readable without reveal
        assert c.get("/api/file?path=node_modules/x.js").json()["hidden"] == "ignore"
        assert c.get("/api/raw?path=node_modules/x.js").status_code == 200
        assert c.get("/api/content?path=.git/config").status_code == 403
        assert c.get("/api/content?path=.git/config&reveal=1").status_code == 403
        assert c.get("/api/content?path=.deltadeck-tmp-x&reveal=1").status_code == 403
    with running(ignored_repo, allow_reveal=False) as c:
        assert c.get("/api/config").json()["reveal_enabled"] is False
        assert c.get("/api/content?path=.env&reveal=1").status_code == 403
        _, _, hid = tree_of(c, hidden=True)
        assert ".env" not in hid and "node_modules" in hid
        names = {e["name"] for e in c.get("/api/hidden?path=node_modules").json()["entries"]}
        assert names == {"pkg", "x.js"}


def test_edit_refuses_hidden(ignored_repo, tmp_path):
    from helpers.store import editing

    with editing(ignored_repo, tmp_path / "edit-data", hide_git=True) as c:
        r = c.put("/api/edit/file", json={"path": "node_modules/x.js", "content": "x", "base_sha256": None})
        assert r.status_code == 403, r.text
        # an existing .env is editable (api/test_deny.py), but only with the version it was loaded at
        r = c.put("/api/edit/file", json={"path": ".env", "content": "x", "base_sha256": None})
        assert r.status_code == 409, r.text
        r = c.put("/api/edit/file", json={"path": "a.log", "content": "x", "base_sha256": None})
        assert r.status_code != 403  # git-ignored files stay editable


def test_no_reveal_flag():
    s = settings_from_args(["--no-reveal"], env={})
    assert s.allow_reveal is False
    assert settings_from_args([], env={"DELTADECK_NO_REVEAL": "1"}).allow_reveal is False
    assert settings_from_args([], env={}).allow_reveal is True
