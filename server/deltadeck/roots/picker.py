"""The native folder dialog of the browser mode: osascript on macOS, zenity on Linux (the desktop
app's dialog is deltadeck.desktop.picker)."""

from __future__ import annotations

import asyncio
import shutil
import sys
from collections.abc import Awaitable, Callable

from ..core.errors import HttpError
from .constants import PICK_PROMPT, PICK_TIMEOUT

Picker = Callable[[], Awaitable[str | None]]  # -> chosen folder, or None if cancelled


class PickerError(HttpError):
    def __init__(self, detail: str, status: int = 500):  # status: what /api/roots/pick answers
        super().__init__(status, detail)


async def _run_dialog(cmd: list[str], cancelled: Callable[[int, str], bool]) -> str | None:
    """Run a folder dialog as a child process (killed on timeout, cancellation or shutdown)."""
    try:
        proc = await asyncio.create_subprocess_exec(*cmd, stdin=asyncio.subprocess.DEVNULL,
                                                    stdout=asyncio.subprocess.PIPE,
                                                    stderr=asyncio.subprocess.PIPE)
    except OSError as e:
        raise PickerError(f"could not open the folder dialog: {e.strerror or e}") from e
    try:
        out, err = await asyncio.wait_for(proc.communicate(), PICK_TIMEOUT)
    except TimeoutError:
        return None  # treated as a cancel
    finally:
        if proc.returncode is None:
            proc.kill()
            await asyncio.shield(proc.wait())
    text, msg = out.decode("utf-8", "replace"), err.decode("utf-8", "replace").strip()
    if proc.returncode == 0:
        text = text.removesuffix("\n")  # keep any other whitespace: it is the name
        return text or None
    if cancelled(proc.returncode, msg):
        return None
    raise PickerError(f"folder dialog failed: {msg[:200] or f'exit {proc.returncode}'}")


async def osascript_picker() -> str | None:
    script = f'POSIX path of (choose folder with prompt "{PICK_PROMPT}")'
    return await _run_dialog(["osascript", "-e", script], lambda rc, msg: "-128" in msg)  # -128: user cancelled


async def zenity_picker() -> str | None:
    return await _run_dialog(["zenity", "--file-selection", "--directory", f"--title={PICK_PROMPT}"],
                             lambda rc, msg: rc in (1, 5))  # 1: cancel, 5: zenity's own timeout


def default_picker() -> Picker | None:
    if sys.platform == "darwin" and shutil.which("osascript"):
        return osascript_picker
    if sys.platform.startswith("linux") and shutil.which("zenity"):
        return zenity_picker
    return None
