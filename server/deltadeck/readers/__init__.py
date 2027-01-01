"""File readers: large-file-safe text chunks (text), CSV and XLSX previews (delimited, xlsx) and
what the two table previews share (table)."""

from .delimited import read_csv  # noqa: F401
from .table import PAGE_OFFSET_MAX  # noqa: F401
from .text import CONTENT_MAX, read_content, text_chunks  # noqa: F401
from .xlsx import read_xlsx  # noqa: F401
