"""Hidden-file settings saved in the data dir (never the folder): defaults, restarts, stale or bad
files, the v1 migration, a shared data dir and one that overlaps the folder."""

import json
import os
import stat

from deltadeck.api.app import create_app
from deltadeck.config import Settings
from deltadeck.hiding import (
    HIDING_FILE,
    MAX_CHOICES,
    MAX_PATHS,
    MAX_RULES,
    HidingPrefs,
    load_prefs,
    prefs_path,
)
from helpers.fs import snapshot_fs, write
from helpers.hiding import write_hiding_v1
from helpers.hiding_api import counts, files, rows, state, upd
from helpers.roots import canon, outer


def test_state_defaults(c):
    s = state(c)
    assert s["root"] == c.root and s["enabled"] is True and s["disabled_reason"] is None
    assert s["hide_git"] is False and s["rules"] == [] and s["show"] == [] and s["hide"] == []
    assert s["hide_dot"] is True
    assert s["extra"] == [] and s["version"] == 0
    assert s["always"] == [".git", ".deltadeck-tmp-*", ".ldv-tmp-*"]
    assert "builtin" not in s and "ignore_patterns" not in s
    assert ".env" in s["deny"]
    assert s["limits"] == {"max_rules": MAX_RULES, "max_rule_len": 512, "max_add": 100,
                           "max_paths": MAX_PATHS, "max_choices": MAX_CHOICES}
    cfg = c.get("/api/config").json()
    assert cfg["hiding_enabled"] is True and "hide_git" not in cfg
    assert {"venv", ".venv", "__pycache__", "node_modules"} <= set(cfg["ignore_patterns"])
    assert not {"build", "dist", "out", "release", "*.pyc"} & set(cfg["ignore_patterns"])
    assert ".claude" not in cfg["ignore_patterns"] and ".github" not in cfg["ignore_patterns"]


def test_saved_in_the_data_dir_only(c, tmp_path, tree):
    before = snapshot_fs(tree)
    r = upd(c, {"add_rules": ["*.log"], "hide": ["docs/old"], "show": ["venv"]})
    assert r.status_code == 200, r.text
    assert snapshot_fs(tree) == before  # nothing written into the folder
    settings = c.sw.app.state.settings
    path = prefs_path(settings)
    assert path == os.path.join(settings.store_dir, HIDING_FILE)
    assert stat.S_IMODE(os.stat(path).st_mode) == 0o600
    assert stat.S_IMODE(os.stat(settings.store_dir).st_mode) == 0o700
    data = json.loads(open(path).read())
    assert data == {"version": 2, "root": c.root, "hide_git": False, "hide_dot": True, "rules": ["*.log"],
                    "show": ["venv"], "hide": ["docs/old"]}
    assert not [n for n in os.listdir(settings.store_dir) if ".tmp-" in n]


def test_prefs_survive_a_restart_and_stale_or_bad_files(tmp_path, tree):
    dd = tmp_path / "data"
    with outer(tree, dd) as c:
        c.root = canon(tree)
        assert upd(c, {"add_rules": ["*.log"], "hide": ["docs/old"], "show": ["venv"]}).status_code == 200
    with outer(tree, dd) as c:
        c.root = canon(tree)
        s = state(c)
        assert (s["rules"], s["show"], s["hide"]) == (["*.log"], ["venv"], ["docs/old"])
        visible, _ = files(c)
        assert "x.log" not in visible and "venv/out.js" in visible and "docs/old/x.md" not in visible
    s = Settings.make(str(tree), data_dir=str(dd))
    p = prefs_path(s)
    with open(p, "w") as f:  # written for another folder (a moved data dir): ignored
        json.dump({"version": 2, "root": "/elsewhere", "rules": ["*.md"], "hide_git": True}, f)
    assert load_prefs(s) == HidingPrefs()
    for bad in ("{not json", "[]", "null"):
        with open(p, "w") as f:
            f.write(bad)
        assert load_prefs(s) == HidingPrefs()
    with open(p, "w") as f:  # invalid entries dropped, unknown keys ignored; in both lists: hidden
        json.dump({"version": 2, "root": s.root, "rules": ["*.log", "..", 7, "*.LOG", "/a"], "hide_git": "yes",
                   "show": ["venv", "../x", 3, ".git/x", "a.md", "", "venv"], "hide": ["A.md", "docs"],
                   "future": 1}, f)
    assert load_prefs(s) == HidingPrefs(False, ("*.log", "/a"), ("venv",), ("A.md", "docs"))


def test_migrate_v1(tmp_path, tree, caplog):
    dd = tmp_path / "data"
    p = write_hiding_v1(tree, dd, hide_git=True, rules=["*.log", "/docs/old", "/notes/a[[]1].md", "/x/*"],
                        builtin_off=["venv"], builtin_on=["dist"])
    raw = open(p, "rb").read()
    with caplog.at_level("INFO", logger="deltadeck"):
        with outer(tree, dd) as c:
            c.root = canon(tree)
            s = state(c)
            assert s["rules"] == ["*.log", "/x/*"]  # glob rules stay
            assert s["hide"] == ["docs/old", "notes/a[1].md"] and s["show"] == []  # literal rules: hide
            assert s["hide_git"] is True
            visible, hid = files(c)
            assert "venv/out.js" not in visible  # builtin_off dropped
            assert hid["docs/old"]["reason"] == "user" and hid["docs/old"]["choice"] == "hide"
            assert open(p, "rb").read() == raw  # opening does not rewrite it
            assert upd(c, {"add_rules": ["*.tmp"]}).status_code == 200
    assert "built-in switches are gone" in caplog.text
    data = json.loads(open(p).read())
    assert data == {"version": 2, "root": canon(tree), "hide_git": True, "hide_dot": True,
                    "rules": ["*.log", "/x/*", "*.tmp"],
                    "show": [], "hide": ["docs/old", "notes/a[1].md"]}


def test_two_apps_sharing_a_data_dir_merge(tmp_path, tree):
    dd = str(tmp_path / "data")
    a1 = create_app(Settings.make(str(tree), data_dir=dd, watch=False, ui_dir=dd + "-no-ui"))
    a2 = create_app(Settings.make(str(tree), data_dir=dd, watch=False, ui_dir=dd + "-no-ui"))
    a1.state.hiding.update(add_rules=["*.log"], hide=["docs/old"])
    a2.state.hiding.update(add_rules=["*.tmp"], show=["venv"])  # re-reads before writing
    assert load_prefs(a1.state.settings) == HidingPrefs(False, ("*.log", "*.tmp"), ("venv",), ("docs/old",))


def test_disabled_when_the_data_dir_overlaps(tmp_path, tree):
    write(tree / ".github" / "ci.yml", "on: push\n")
    before = snapshot_fs(tree)
    with outer(tree, tree / ".data") as c:
        c.root = canon(tree)
        s = state(c)
        assert s["enabled"] is False and "overlaps" in s["disabled_reason"] and s["rules"] == []
        assert s["hide_dot"] is False and ".github/ci.yml" in files(c)[0]  # no way to show them
        assert c.get("/api/config").json()["hiding_enabled"] is False
        r = upd(c, {"add_rules": ["*.log"]})
        assert r.status_code == 409 and "overlaps" in r.json()["detail"]
        r = upd(c, {"show": ["venv"]})
        assert r.status_code == 409
        assert "venv" in rows(c)  # the GETs still work
        assert counts(c, "venv") == {"venv": {"files": 1, "more": False}}
    assert not (tree / ".data").exists() or not list((tree / ".data").rglob(HIDING_FILE))
    assert {k for k in snapshot_fs(tree) if not k.startswith(".data")} == set(before)
