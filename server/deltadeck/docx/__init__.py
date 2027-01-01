"""Read-only .docx conversion: one pipeline, two outputs.

    convert_cached(real, images=)     -> DocxResult for a file on disk (cached by path, mtime, size)
    convert_blob_cached(oid, read)    -> DocxResult without images for a git blob (cached by object id)
    convert_docx(real|bytes, images=) -> uncached DocxResult: sanitized HTML (images as data: URIs,
                                         or none), markdown for search / change tracking / agents,
                                         the block line map and the warnings

mammoth turns the document into HTML; that HTML is then parsed (html.parser) into a small tree
that keeps only an allowlist of tags and attributes, and the same tree is serialised back to HTML
and converted to markdown. Before mammoth sees the file, the zip's directory is checked (sizes,
ratios, member count) and every part that looks like XML - by its content, not its name, since
mammoth follows the relationships to any part - is size-checked and scanned for DOCTYPE / ENTITY
declarations, so mammoth (xml.dom.minidom) never parses a zip bomb, an oversized DOM or an
entity-expansion attack. Results are cached by (real path, mtime, size), git blobs by object id.

limits (every cap), result (DocxResult, DocxError), package (zip checks), sanitize (the allow-listed
tree), markdown, convert (one uncached conversion) and cache (the cached entry points)."""

from .cache import cache_clear, convert_blob_cached, convert_cached  # noqa: F401
from .convert import convert_docx  # noqa: F401
from .limits import DOCX_MAX  # noqa: F401
from .result import DocxError, DocxResult  # noqa: F401
from .sanitize import safe_href, sanitize, to_html  # noqa: F401
