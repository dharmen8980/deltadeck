"""Every size, count and time limit of the .docx pipeline. package, convert and cache read them
as `limits.NAME` when they run, so a test patches them here."""

from ..core.units import MB
from ..readers.text import CONTENT_MAX

DOCX_MAX = 20 * MB  # the .docx file itself
UNCOMPRESSED_MAX = 128 * MB  # sum of the declared uncompressed sizes of every zip member
XML_PART_MAX = 8 * MB  # one XML part (minidom builds a DOM of it)
XML_TOTAL_MAX = 24 * MB  # all XML parts together (mammoth parses up to six of them)
XML_TOTAL_BACKGROUND_MAX = 12 * MB  # search indexing skips bigger documents
BUSY_TIMEOUT = 30.0  # seconds a request waits for a running conversion, then 503
RATIO_MAX = 200  # uncompressed / compressed, for members over RATIO_MIN
RATIO_MIN = 1 * MB
MEMBERS_MAX = 10_000
IMAGE_MAX = 5 * MB  # one embedded image
IMAGES_TOTAL_MAX = 16 * MB  # all embedded images of a document
IMAGES_COUNT_MAX = 200
HTML_MAX = 4 * MB  # the markup without image data
MARKDOWN_MAX = CONTENT_MAX  # UTF-8 bytes; fits /api/content-sized snapshots and the search limit
WARNINGS_MAX = 20
CACHE_ENTRIES = 16
CACHE_BYTES = 96 * MB

IMAGE_TYPES = {"image/png", "image/jpeg", "image/gif", "image/webp", "image/bmp"}
OLE_MAGIC = b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1"  # encrypted .docx and old .doc files
