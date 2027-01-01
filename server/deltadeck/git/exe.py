"""Finding git: the executable to run (PATH, the usual places, Xcode's real git on macOS), its
version, and the minimal environment every git call runs with."""

from __future__ import annotations

import logging
import os
import shutil
import subprocess
import sys
import threading

from .constants import DETECT_TIMEOUT, GIT_MIN_VERSION, VERSION

log = logging.getLogger("deltadeck")

_found: dict[tuple[str, str], str | None] = {}
_versions: dict[str, tuple[int, int]] = {}
_found_lock = threading.Lock()


def base_env(exe: str | None = None) -> dict[str, str]:
    """The whole environment of a git call: nothing inherited but HOME (git looks there for the
    user's ignore and attributes files; config from it is off) and a fixed PATH."""
    path = ["/usr/bin", "/bin"]
    if exe:
        path.insert(0, os.path.dirname(exe))
    env = {
        "PATH": os.pathsep.join(path),
        "LC_ALL": "C",
        "LANG": "C",
        "GIT_CONFIG_NOSYSTEM": "1",
        "GIT_CONFIG_GLOBAL": os.devnull,
        "GIT_ATTR_NOSYSTEM": "1",
        "GIT_TERMINAL_PROMPT": "0",
        "GIT_OPTIONAL_LOCKS": "0",
        "GIT_NO_LAZY_FETCH": "1",
        "GIT_LITERAL_PATHSPECS": "1",
        "GIT_NO_REPLACE_OBJECTS": "1",
        "GIT_ADVICE": "0",
        "GIT_PAGER": "cat",
        "PAGER": "cat",
        "GIT_SSH_COMMAND": "false",
        "GIT_ASKPASS": "false",
        "SSH_ASKPASS": "false",
        "GIT_EDITOR": "false",
    }
    home = os.environ.get("HOME")
    if home and os.path.isabs(home):
        env["HOME"] = home
    return env


def _version(exe: str) -> tuple[int, int] | None:
    try:
        p = subprocess.run([exe, "--version"], env=base_env(exe), stdin=subprocess.DEVNULL,
                           capture_output=True, timeout=DETECT_TIMEOUT, cwd="/", check=False)
    except (OSError, subprocess.SubprocessError):
        return None
    m = VERSION.search(p.stdout.decode("utf-8", "replace")) if p.returncode == 0 else None
    return (int(m.group(1)), int(m.group(2))) if m else None


def _xcode_git() -> str | None:
    """macOS: /usr/bin/git is a shim that opens an "install the command line developer tools"
    dialog when they are missing. `xcode-select -p` only prints the active developer dir (exit 2
    if there is none), so ask it and run the real git inside that dir directly."""
    try:
        p = subprocess.run(["/usr/bin/xcode-select", "-p"], stdin=subprocess.DEVNULL, capture_output=True,
                           timeout=DETECT_TIMEOUT, env={"PATH": "/usr/bin:/bin"}, cwd="/", check=False)
    except (OSError, subprocess.SubprocessError):
        return None
    dev = p.stdout.decode("utf-8", "replace").strip()
    if p.returncode != 0 or not os.path.isabs(dev):
        return None
    exe = os.path.join(dev, "usr", "bin", "git")
    return exe if os.path.isfile(exe) and os.access(exe, os.X_OK) else None


def _candidates(path_env: str) -> list[str]:
    out = []
    dirs = [d for d in path_env.split(os.pathsep) if os.path.isabs(d)]
    found = shutil.which("git", path=os.pathsep.join(dirs)) if dirs else None
    if found:
        out.append(found)
    # A Finder-launched desktop app gets PATH=/usr/bin:/bin:/usr/sbin:/sbin: also try the usual places.
    out += ["/opt/homebrew/bin/git", "/usr/local/bin/git", "/usr/bin/git", "/bin/git"]
    return list(dict.fromkeys(out))


def find_git(setting: str = "", path_env: str | None = None) -> str | None:
    """The git executable to use, or None. `setting` (--git / DELTADECK_GIT): "" = detect,
    "off" = disabled, else an absolute path. Cached per process."""
    setting = (setting or "").strip()
    if setting.lower() in ("off", "0", "false", "no", "none"):
        return None
    path_env = os.environ.get("PATH", "") if path_env is None else path_env
    key = (setting, path_env)
    with _found_lock:
        if key in _found:
            return _found[key]
    exe = None
    if setting:
        if not os.path.isabs(setting) or not os.path.isfile(setting) or not os.access(setting, os.X_OK):
            log.warning("git: DELTADECK_GIT / --git %r is not an executable file; git features are off", setting)
            cands = []
        else:
            cands = [setting]
    else:
        cands = _candidates(path_env)
    for c in cands:
        if not (os.path.isfile(c) and os.access(c, os.X_OK)):
            continue
        real = os.path.realpath(c)
        if sys.platform == "darwin" and real == "/usr/bin/git":
            real = _xcode_git()  # never run the shim itself
            if real is None:
                continue
        v = _version(real)
        if v is None:
            continue
        if v < GIT_MIN_VERSION:
            log.warning("git: %s is version %d.%d, %d.%d or newer is needed", real, *v, *GIT_MIN_VERSION)
            continue
        exe = real
        break
    with _found_lock:
        _found[key] = exe
        if exe is not None:
            _versions[exe] = v
    return exe


def version_of(exe: str) -> tuple[int, int]:
    """The version find_git saw for exe (it found it, so it is at least GIT_MIN_VERSION)."""
    with _found_lock:
        v = _versions.get(exe)
    return v if v is not None else (_version(exe) or GIT_MIN_VERSION)
