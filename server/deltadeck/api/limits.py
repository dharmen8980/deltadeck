"""Request-size limits of the JSON bodies and the client id echoed in SSE events."""

from __future__ import annotations

from ..core.units import KB, MB
from .constants import MAX_UPLOAD_FILES

CLIENT_ID_MAX = 64  # characters of the optional "client" id (seen, hiding)
JSON_ESCAPE_FACTOR = 6  # one UTF-16 code unit JSON-encodes to at most 6 bytes (\u00XX)
EDIT_JSON_HEADROOM = 64 * KB  # the other fields of an edit request
UPLOAD_HEADROOM = 1 * MB  # multipart framing and form fields of an upload
SEEN_JSON_HEADROOM = 4 * MB  # mark entries and the other fields of a seen request


def json_budget(text_max: int, headroom: int) -> int:
    """Bytes a JSON body carrying a text of at most `text_max` characters may take."""
    return text_max * JSON_ESCAPE_FACTOR + headroom


def upload_budget(file_max: int) -> int:
    """Bytes an upload request of MAX_UPLOAD_FILES files of at most `file_max` bytes may take."""
    return file_max * MAX_UPLOAD_FILES + UPLOAD_HEADROOM
