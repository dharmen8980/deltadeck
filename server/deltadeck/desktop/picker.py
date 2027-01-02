"""The RootSwitcher's folder picker in desktop mode: the shell's native folder dialog."""

from __future__ import annotations

import os
from http import HTTPStatus

from ..roots.constants import PICK_PROMPT, PICK_TIMEOUT
from ..roots.picker import Picker, PickerError
from .bridge import BridgeClient, BridgeError, bridge_detail


def bridge_picker(client: BridgeClient, *, prompt: str = PICK_PROMPT, timeout: float = PICK_TIMEOUT) -> Picker:
    """A RootSwitcher picker backed by the shell's native folder dialog (a sheet on its window)."""

    async def pick() -> str | None:
        try:
            status, obj = await client.post("/pick", {"prompt": prompt}, timeout=timeout)
        except TimeoutError:
            return None  # treated as a cancel, like the osascript/zenity dialogs
        except BridgeError as e:
            raise PickerError(f"folder dialog failed: {e.detail}") from e
        if status == HTTPStatus.CONFLICT:
            raise PickerError("a folder dialog is already open", 409)
        if status == HTTPStatus.UNAUTHORIZED:
            raise PickerError("folder dialog failed: the desktop bridge refused our token")
        if status != HTTPStatus.OK:
            raise PickerError(f"folder dialog failed: {bridge_detail(obj, status)}")
        path = obj.get("path")
        if path is None or path == "":
            return None
        if not isinstance(path, str) or not os.path.isabs(path) or "\0" in path:
            raise PickerError("folder dialog failed: the desktop bridge returned an invalid path")
        return path

    return pick
