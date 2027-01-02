"""The system Google Chrome: where it is, the locked-down flags it runs with, and the sweep of
throw-away profiles a crashed server left behind."""

from __future__ import annotations

import os
import shutil
import sys
import tempfile
import time

from ..config.env import env_var

CHROME_ARGS = [
    "--disable-background-networking",
    "--disable-component-update",
    "--disable-sync",
    "--disable-default-apps",
    "--disable-domain-reliability",
    "--disable-breakpad",
    "--disable-crash-reporter",
    "--metrics-recording-only",  # record nothing upstream: reporting stays disabled
    "--disable-client-side-phishing-detection",
    "--disable-extensions",
    "--disable-background-timer-throttling",
    ("--disable-features=Translate,OptimizationHints,MediaRouter,DialMediaRouteProvider,"
     "AutofillServerCommunication,CertificateTransparencyComponentUpdater,InterestFeedContentSuggestions"),
    "--no-first-run",
    "--no-default-browser-check",
    "--no-pings",
    "--no-service-autorun",
    "--password-store=basic",
    "--use-mock-keychain",
    # Belt and braces: nothing but loopback resolves, even for Chrome's own requests.
    "--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1",
]

PROFILE_PREFIX = "deltadeck-chrome-"
STALE_PROFILE_S = 600.0
_SINGLETON_LOCK = "SingletonLock"  # Chrome's lock symlink inside an open profile


def _pid_alive(pid: int) -> bool:
    try:
        os.kill(pid, 0)
    except ProcessLookupError:
        return False
    except PermissionError:
        return True
    except OSError:
        return False
    return True


def _profile_in_use(path: str) -> bool:
    """Chrome keeps a `SingletonLock` symlink to `<host>-<pid>` while a profile is open."""
    try:
        target = os.readlink(os.path.join(path, _SINGLETON_LOCK))
    except OSError:
        return False
    pid = target.rsplit("-", 1)[-1]
    return pid.isdigit() and _pid_alive(int(pid))


def sweep_stale_profiles(tmpdir: str | None = None, *, max_age_s: float = STALE_PROFILE_S,
                         keep: str | None = None) -> list[str]:
    """Remove temporary Chrome profiles left behind by a crashed or SIGKILLed server:
    `deltadeck-chrome-*` directories in the temp dir older than `max_age_s` that no live Chrome uses."""
    base = tmpdir or tempfile.gettempdir()
    removed: list[str] = []
    now = time.time()
    try:
        entries = list(os.scandir(base))
    except OSError:
        return removed
    for e in entries:
        if not e.name.startswith(PROFILE_PREFIX) or e.path == keep:
            continue
        try:
            if not e.is_dir(follow_symlinks=False) or now - e.stat(follow_symlinks=False).st_mtime < max_age_s:
                continue
        except OSError:
            continue
        if _profile_in_use(e.path):
            continue
        shutil.rmtree(e.path, ignore_errors=True)
        removed.append(e.path)
    return removed


def find_chrome() -> str | None:
    """Path of the system Google Chrome, or None. `DELTADECK_CHROME` overrides."""
    env = env_var(os.environ, "CHROME")
    if env:
        return env if os.path.isfile(env) and os.access(env, os.X_OK) else None
    cands: list[str] = []
    if sys.platform == "darwin":
        app = "Google Chrome.app/Contents/MacOS/Google Chrome"
        cands += [f"/Applications/{app}", os.path.expanduser(f"~/Applications/{app}")]
    elif sys.platform.startswith("linux"):
        cands += ["/opt/google/chrome/chrome"]
        cands += [p for p in (shutil.which(n) for n in ("google-chrome", "google-chrome-stable")) if p]
    elif sys.platform == "win32":
        for base in (os.environ.get("PROGRAMFILES"), os.environ.get("PROGRAMFILES(X86)"),
                     os.environ.get("LOCALAPPDATA")):
            if base:
                cands.append(os.path.join(base, "Google", "Chrome", "Application", "chrome.exe"))
    for c in cands:
        if os.path.isfile(c) and os.access(c, os.X_OK):
            return c
    return None
