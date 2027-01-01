"""Which backstop timers a root gets: the default intervals, shorter on a network volume (detected by
the type of the mount holding the root)."""

from __future__ import annotations

import subprocess
import sys

# Backstop timers (seconds; Settings.reconcile_interval / full_reconcile_interval override them).
DEFAULT_RESCAN_S = 300.0  # directory pass: entries created, deleted or renamed behind the watcher's back
DEFAULT_FULL_RESCAN_S = 1800.0  # full pass: also files edited in place
REMOTE_RESCAN_S = 60.0  # the same on a network volume, where the watcher sees only this machine's changes
REMOTE_FULL_RESCAN_S = 600.0
REMOTE_FS = frozenset({"smbfs", "nfs", "nfs4", "afpfs", "webdav", "cifs", "smb3", "smb2", "ftp", "9p", "sshfs",
                       "fuse.sshfs", "fuse.rclone", "davfs", "fuse.davfs2", "osxfuse", "macfuse", "fuse.s3fs"})
MOUNT_CMD = "/sbin/mount"  # macOS: lists "<device> on <mount point> (<type>, <options>)"
MOUNT_TIMEOUT_S = 5
PROC_MOUNTS = "/proc/self/mounts"  # Linux: "<device> <mount point> <type> <options> ..."
MOUNTS_MIN_FIELDS = 3  # a /proc/self/mounts line needs at least device, mount point and type


def is_remote_fs(fstype: str | None) -> bool:
    """A network volume, or a FUSE mount ('fuse.*' on Linux), where the watcher may miss changes."""
    t = (fstype or "").lower()
    return t in REMOTE_FS or t.startswith("fuse.")


def mount_type(path: str) -> str | None:
    """Filesystem type of the mount holding path (`mount` on macOS, /proc/self/mounts on Linux), or
    None if unknown. Best effort: used only to pick the backstop timers."""
    mounts: list[tuple[str, str]] = []
    try:
        if sys.platform == "darwin":
            out = subprocess.run([MOUNT_CMD], capture_output=True, text=True,
                                 timeout=MOUNT_TIMEOUT_S, check=False).stdout
            for line in out.splitlines():
                head, sep, opts = line.rpartition(" (")
                if sep and " on " in head:
                    mounts.append((head.split(" on ", 1)[1], opts.split(",", 1)[0].strip(" )")))
        elif sys.platform.startswith("linux"):
            with open(PROC_MOUNTS, encoding="utf-8", errors="replace") as f:
                for line in f:
                    parts = line.split()
                    if len(parts) >= MOUNTS_MIN_FIELDS:
                        mounts.append((parts[1].encode().decode("unicode_escape"), parts[2]))
    except (OSError, subprocess.SubprocessError, ValueError):
        return None
    best, kind = "", None
    for mnt, fstype in mounts:
        m = mnt.rstrip("/") or "/"
        if (path == m or path.startswith(m.rstrip("/") + "/")) and len(m) >= len(best):
            best, kind = m, fstype
    return kind


def backstop_intervals(settings) -> tuple[float, float, bool]:
    """(directory pass, full pass, remote volume) in seconds; 0 turns a timer off. Unset settings get
    the defaults, shorter on a network volume."""
    quick, full = settings.reconcile_interval, settings.full_reconcile_interval
    remote = is_remote_fs(mount_type(settings.root))
    if quick is None:
        quick = REMOTE_RESCAN_S if remote else DEFAULT_RESCAN_S
    if full is None:
        full = REMOTE_FULL_RESCAN_S if remote else DEFAULT_FULL_RESCAN_S
    return max(0.0, float(quick)), max(0.0, float(full)), remote
