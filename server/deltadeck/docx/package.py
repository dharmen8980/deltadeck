"""The zip checks that run before mammoth reads anything: sizes, ratios, member count, encryption,
and every part that looks like XML size-checked and scanned for DOCTYPE / ENTITY declarations."""

from __future__ import annotations

import io
import re
import zipfile

from ..core.units import MB
from . import limits
from .result import DocxError

_DECL = re.compile(rb"<!\s*(DOCTYPE|ENTITY)", re.IGNORECASE)
_HEAD_BYTES = 4096  # read to tell whether a part is XML
_SCAN_CHUNK = 1 * MB  # entity scan read size
_SCAN_OVERLAP = 32  # bytes carried between chunks so no declaration is split
_UTF16_PROBE = 64  # a NUL this early means UTF-16 without a BOM
_ENCRYPTED_FLAG = 0x1  # zip general-purpose flag bit 0


def _looks_like_xml(z: zipfile.ZipFile, info: zipfile.ZipInfo) -> bool:
    """True when the part could be parsed as XML, whatever its name: mammoth follows the
    relationships (any Target), not the extension. A part is XML unless its first significant
    character (after a BOM and whitespace, UTF-16 decoded) is something other than '<'."""
    if info.file_size == 0:
        return False
    with z.open(info) as f:
        head = f.read(_HEAD_BYTES)
    if head[:3] == b"\xef\xbb\xbf":
        head = head[3:]
    if head[:2] in (b"\xff\xfe", b"\xfe\xff"):
        return True
    if head[:1] == b"\0" or head[1:2] == b"\0":  # UTF-16 without a BOM
        text = head[:len(head) & ~1].decode("utf-16-be" if head[:1] == b"\0" else "utf-16-le", errors="ignore")
        text = text.lstrip(" \t\r\n")
        return not text or text[0] == "<"
    head = head.lstrip(b" \t\r\n")
    return not head or head[:1] == b"<"  # all whitespace so far: count it as XML


def _xml_declares_entities(z: zipfile.ZipFile, info: zipfile.ZipInfo) -> bool:
    """True when the part has a DOCTYPE or ENTITY declaration (never present in a real docx).
    UTF-16 parts are checked decoded; read in chunks with an overlap so no match is split."""
    tail = b""
    first = True
    utf16 = None
    with z.open(info) as f:
        while chunk := f.read(_SCAN_CHUNK):
            if first:
                first = False
                if chunk[:2] in (b"\xff\xfe", b"\xfe\xff") or b"\0" in chunk[:_UTF16_PROBE]:
                    utf16 = "utf-16-be" if chunk[:2] == b"\xfe\xff" or chunk[:1] == b"\0" else "utf-16-le"
            if utf16:
                chunk = chunk.decode(utf16, errors="ignore").encode("utf-8")
            data = tail + chunk
            if _DECL.search(data):
                return True
            tail = data[-_SCAN_OVERLAP:]
    return False


def check_package(z: zipfile.ZipFile, *, xml_total_max: int | None = None) -> None:
    """Refuse zip bombs, oversized XML and entity declarations before mammoth reads anything.
    Every part that looks like XML counts (see _looks_like_xml), not only *.xml / *.rels."""
    infos = z.infolist()
    if len(infos) > limits.MEMBERS_MAX:
        raise DocxError(422, "not a usable .docx: too many parts")
    total = 0
    for i in infos:
        if i.flag_bits & _ENCRYPTED_FLAG:
            raise DocxError(422, "the document is encrypted")
        total += i.file_size
        if i.file_size > limits.RATIO_MIN and i.file_size > limits.RATIO_MAX * max(i.compress_size, 1):
            raise DocxError(413, "refused: a part of the document expands too much (zip bomb?)")
    if total > limits.UNCOMPRESSED_MAX:
        raise DocxError(413, f"document too large when uncompressed ({total} bytes)")
    names = {i.filename for i in infos}
    # mammoth finds the main part through _rels/.rels (some writers name it word/document2.xml),
    # else falls back to word/document.xml
    if "word/document.xml" not in names and "_rels/.rels" not in names:
        raise DocxError(422, "not a .docx document (no word/document.xml)")
    xml_max = limits.XML_TOTAL_MAX if xml_total_max is None else xml_total_max
    xml = [i for i in infos if _looks_like_xml(z, i)]
    xml_total = 0
    for i in xml:
        if i.file_size > limits.XML_PART_MAX:
            raise DocxError(413, f"document part too large to read ({i.file_size} bytes)")
        xml_total += i.file_size
        if xml_total > xml_max:
            raise DocxError(413, f"document too large to read (over {xml_max // MB} MB of XML)")
    for i in xml:
        if _xml_declares_entities(z, i):
            raise DocxError(422, "refused: the document declares XML entities (DOCTYPE)")


def open_package(source: str | bytes) -> tuple[bytes, zipfile.ZipFile]:
    if isinstance(source, bytes):
        data = source
    else:
        with open(source, "rb") as f:
            data = f.read(limits.DOCX_MAX + 1)
    if len(data) > limits.DOCX_MAX:
        raise DocxError(413, f"document larger than {limits.DOCX_MAX // MB} MB")
    if data[:len(limits.OLE_MAGIC)] == limits.OLE_MAGIC:
        raise DocxError(422, "password-protected document, or an old .doc file (not supported)")
    try:
        z = zipfile.ZipFile(io.BytesIO(data))
    except (zipfile.BadZipFile, OSError, ValueError):
        raise DocxError(422, "not a .docx document (not a zip file)") from None
    return data, z
