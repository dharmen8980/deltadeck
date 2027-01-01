"""File-system helpers: write a file, snapshot a tree, probe case sensitivity."""

import os


def write(path, text=""):
    path.parent.mkdir(parents=True, exist_ok=True)
    if isinstance(text, bytes):
        path.write_bytes(text)
    else:
        path.write_text(text)
    return path


def snapshot_fs(path):
    """{relative path: (is_dir, bytes|None, mode)} for everything under path (links not followed)."""
    out = {}
    for dirpath, dirs, files in os.walk(path):
        for n in dirs + files:
            p = os.path.join(dirpath, n)
            rel = os.path.relpath(p, path)
            st = os.lstat(p)
            if os.path.islink(p):
                out[rel] = ("link", os.readlink(p), st.st_mode)
            elif os.path.isdir(p):
                out[rel] = ("dir", None, st.st_mode)
            else:
                with open(p, "rb") as f:
                    out[rel] = ("file", f.read(), st.st_mode)
    return out


def case_insensitive(path) -> bool:
    """True if the file system holding the directory `path` ignores case (probed with a file)."""
    probe = path / "zqCaseProbe"
    probe.write_text("x")
    try:
        return os.path.exists(path / "zqcaseprobe")
    finally:
        probe.unlink()
