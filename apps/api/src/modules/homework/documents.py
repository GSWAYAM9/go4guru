"""Document handling for Homework AI: PDF sanitising/splitting, Word (.docx) and plain text.

Every uploaded file is turned into an ordered list of *logical pages* (``PageSource``). A
logical page is what one OCR/reading step looks at: one PDF page, one photo, one picture
embedded in a Word file, or one block of typed text. Pages are re-derived from the stored,
sanitised file whenever they are needed, so no extra copies are stored.

Security:
- PDFs are rewritten page by page with pypdf. Document-level actions (OpenAction, JavaScript,
  embedded files, forms) are not copied, and page actions (/AA), annotations and associated
  files (/AF) are dropped.
  The rewritten file is checked again for active content before it is accepted.
- Word files are read as a ZIP with entry-count and total-size caps (zip-bomb guard), and XML
  with a DTD/entity declaration is refused (XML-bomb guard). Macros are never executed; .docm
  is not accepted.
"""

from __future__ import annotations

import io
import re
import zipfile
from dataclasses import dataclass
from typing import Literal
from xml.etree import ElementTree as ET

PageKind = Literal["image", "pdf_page", "pdf_whole", "docx_text", "docx_image", "text"]

_DANGEROUS_PDF_TOKENS = (
    b"/JavaScript",
    b"/JS",
    b"/OpenAction",
    b"/Launch",
    b"/EmbeddedFile",
    b"/RichMedia",
)

# ZIP guards for .docx
_DOCX_MAX_ENTRIES = 2000
_DOCX_MAX_UNCOMPRESSED = 60 * 1024 * 1024
_DOCX_MAX_IMAGES = 30
_DOCX_MIN_IMAGE_BYTES = 6 * 1024  # skip bullets/icons
_TEXT_PAGE_CHARS = 6000

_W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
_M = "{http://schemas.openxmlformats.org/officeDocument/2006/math}"


class DocumentError(ValueError):
    """A document could not be read safely; ``code`` is a stable API error code."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


@dataclass(frozen=True, slots=True)
class PageSource:
    """Where a logical page comes from inside one stored file."""

    kind: PageKind
    index: int  # page number inside a PDF, image number inside a .docx, text block number
    label: str


# ---------------------------------------------------------------------------
# Format sniffing for container formats
# ---------------------------------------------------------------------------


def looks_like_docx(data: bytes) -> bool:
    if data[:4] != b"PK\x03\x04":
        return False
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as zf:
            names = set(zf.namelist())
    except (zipfile.BadZipFile, OSError, ValueError):
        return False
    return "word/document.xml" in names and "[Content_Types].xml" in names


def legacy_office_format(data: bytes) -> str | None:
    """Name of an office format we recognise but do not read (so the error can say what to do)."""
    if data[:8] == b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1":
        return "Word 97-2003 (.doc)"
    if data[:4] == b"PK\x03\x04":
        try:
            with zipfile.ZipFile(io.BytesIO(data)) as zf:
                names = set(zf.namelist())
                if "mimetype" in names:
                    mime = zf.read("mimetype")[:100]
                    if b"opendocument.text" in mime:
                        return "OpenDocument (.odt)"
                if "word/vbaProject.bin" in names:
                    return "macro-enabled Word (.docm)"
        except (zipfile.BadZipFile, OSError, ValueError, KeyError):
            return None
    return None


def decode_plain_text(data: bytes) -> str | None:
    """Return text if the bytes are a plain UTF-8/UTF-16 text file, else None."""
    if b"\x00" in data[:4096] and not data.startswith((b"\xff\xfe", b"\xfe\xff")):
        return None
    for enc in ("utf-8-sig", "utf-16"):
        if enc == "utf-16" and not data.startswith((b"\xff\xfe", b"\xfe\xff")):
            continue
        try:
            text = data.decode(enc)
        except UnicodeDecodeError:
            continue
        printable = sum(1 for ch in text[:4000] if ch.isprintable() or ch in "\r\n\t")
        if text and printable / max(1, min(len(text), 4000)) > 0.95:
            return text
    return None


# ---------------------------------------------------------------------------
# PDF
# ---------------------------------------------------------------------------


def _has_active_content(data: bytes) -> str | None:
    for token in _DANGEROUS_PDF_TOKENS:
        if re.search(re.escape(token) + rb"(?![A-Za-z0-9])", data):
            return token.decode()
    return None


def _open_pdf(data: bytes):  # type: ignore[no-untyped-def]
    from pypdf import PdfReader
    from pypdf.errors import PdfReadError

    try:
        reader = PdfReader(io.BytesIO(data), strict=False)
        if reader.is_encrypted:
            try:
                unlocked = bool(reader.decrypt(""))
            except Exception:
                unlocked = False
            if not unlocked:
                raise DocumentError(
                    "PDF_PASSWORD_PROTECTED",
                    "This PDF is password-protected. Remove the password and upload it again.",
                )
        _ = len(reader.pages)
        return reader
    except DocumentError:
        raise
    except (PdfReadError, ValueError, KeyError, TypeError, OSError, RecursionError) as exc:
        raise DocumentError(
            "MALFORMED_PDF", "This PDF appears damaged and could not be opened."
        ) from exc


def sanitize_pdf(data: bytes, *, max_pages: int) -> tuple[bytes, int, tuple[str, ...]]:
    """Rewrite a PDF without scripts, actions, attachments or annotations.

    Returns (sanitised bytes, page count, warnings). Raises DocumentError when the file cannot be
    read, has too many pages, or still carries active content after rewriting.
    """
    from pypdf import PdfWriter
    from pypdf.generic import NameObject

    reader = _open_pdf(data)
    page_count = len(reader.pages)
    if page_count == 0:
        raise DocumentError("EMPTY_PDF", "This PDF has no pages.")
    if page_count > max_pages:
        raise DocumentError(
            "PDF_PAGE_LIMIT_EXCEEDED",
            f"This PDF has {page_count} pages; the limit is {max_pages} pages per submission.",
        )

    warnings: list[str] = []
    if _has_active_content(data):
        warnings.append("Removed scripts or automatic actions from the PDF before reading it.")

    writer = PdfWriter()
    try:
        for page in reader.pages:
            # Page actions, annotations (links, forms, file attachments) and associated files
            # (e.g. Adobe Scan attaches a small JSON file to every page).
            for key in ("/AA", "/Annots", "/AF"):
                if NameObject(key) in page:
                    del page[NameObject(key)]
            writer.add_page(page)
        out = io.BytesIO()
        writer.write(out)
    except DocumentError:
        raise
    except Exception as exc:
        raise DocumentError(
            "MALFORMED_PDF", "This PDF appears damaged and could not be processed."
        ) from exc

    cleaned = out.getvalue()
    leftover = _has_active_content(cleaned)
    if leftover:
        raise DocumentError(
            "UNSAFE_PDF_PAYLOAD",
            f"This PDF contains active content ({leftover}) that could not be removed safely.",
        )
    return cleaned, page_count, tuple(warnings)


def pdf_single_page(data: bytes, page_index: int) -> bytes:
    """Return page ``page_index`` (0-based) of a sanitised PDF as its own one-page PDF."""
    from pypdf import PdfWriter

    reader = _open_pdf(data)
    if not 0 <= page_index < len(reader.pages):
        raise DocumentError("PAGE_NOT_FOUND", "That page does not exist in the PDF.")
    writer = PdfWriter()
    writer.add_page(reader.pages[page_index])
    out = io.BytesIO()
    writer.write(out)
    return out.getvalue()


def pdf_page_text(data: bytes, page_index: int) -> str:
    """Digital text of one PDF page ("" for scans or on any extraction error)."""
    try:
        reader = _open_pdf(data)
        return (reader.pages[page_index].extract_text() or "").strip()
    except Exception:
        return ""


# ---------------------------------------------------------------------------
# Word (.docx)
# ---------------------------------------------------------------------------


@dataclass(frozen=True, slots=True)
class DocxContent:
    text: str
    images: tuple[tuple[str, bytes], ...]  # (mime, bytes) in document order


def _safe_xml(raw: bytes) -> ET.Element:
    head = raw[:4096].lower()
    if b"<!doctype" in head or b"<!entity" in raw.lower():
        raise DocumentError("UNSAFE_DOCX", "This Word file contains XML that is not allowed.")
    try:
        return ET.fromstring(raw)  # noqa: S314 - DTD/entities rejected above
    except ET.ParseError as exc:
        raise DocumentError("MALFORMED_DOCX", "This Word file appears damaged.") from exc


def _paragraph_text(p: ET.Element) -> str:
    parts: list[str] = []
    for node in p.iter():
        if node.tag in (f"{_W}t", f"{_M}t") and node.text:
            parts.append(node.text)
        elif node.tag == f"{_W}tab":
            parts.append("\t")
        elif node.tag in (f"{_W}br", f"{_W}cr"):
            parts.append("\n")
    return "".join(parts).strip()


def _image_mime(data: bytes) -> str | None:
    if data[:3] == b"\xff\xd8\xff":
        return "image/jpeg"
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return None


def read_docx(data: bytes) -> DocxContent:
    """Extract paragraph/table text (incl. equations) and embedded photos from a .docx."""
    try:
        zf = zipfile.ZipFile(io.BytesIO(data))
    except (zipfile.BadZipFile, OSError, ValueError) as exc:
        raise DocumentError("MALFORMED_DOCX", "This Word file appears damaged.") from exc
    with zf:
        infos = zf.infolist()
        if (
            len(infos) > _DOCX_MAX_ENTRIES
            or sum(i.file_size for i in infos) > _DOCX_MAX_UNCOMPRESSED
        ):
            raise DocumentError(
                "DOCX_TOO_COMPLEX", "This Word file is too large to read once uncompressed."
            )
        names = {i.filename for i in infos}
        if "word/vbaProject.bin" in names:
            raise DocumentError(
                "UNSAFE_DOCX", "Macro-enabled Word files are not accepted. Save it as .docx or PDF."
            )
        root = _safe_xml(zf.read("word/document.xml"))
        body = root.find(f"{_W}body")
        lines: list[str] = []
        if body is not None:
            for block in body:
                if block.tag == f"{_W}p":
                    txt = _paragraph_text(block)
                    if txt:
                        lines.append(txt)
                elif block.tag == f"{_W}tbl":
                    for row in block.iter(f"{_W}tr"):
                        cells = [
                            " ".join(_paragraph_text(p) for p in cell.iter(f"{_W}p")).strip()
                            for cell in row.iter(f"{_W}tc")
                        ]
                        if any(cells):
                            lines.append(" | ".join(cells))

        # Embedded pictures, in the order the document references them.
        images: list[tuple[str, bytes]] = []
        rel_targets: dict[str, str] = {}
        if "word/_rels/document.xml.rels" in names:
            rels = _safe_xml(zf.read("word/_rels/document.xml.rels"))
            for rel in rels:
                rid, target = rel.get("Id"), rel.get("Target") or ""
                if rid and target.startswith("media/"):
                    rel_targets[rid] = "word/" + target
        ordered: list[str] = []
        for node in root.iter():
            for attr, val in node.attrib.items():
                if (
                    attr.endswith("}embed")
                    and val in rel_targets
                    and rel_targets[val] not in ordered
                ):
                    ordered.append(rel_targets[val])
        for name in ordered:
            if name not in names or len(images) >= _DOCX_MAX_IMAGES:
                continue
            blob = zf.read(name)
            mime = _image_mime(blob)
            if mime and len(blob) >= _DOCX_MIN_IMAGE_BYTES:
                images.append((mime, blob))
    return DocxContent(text="\n".join(lines).strip(), images=tuple(images))


# ---------------------------------------------------------------------------
# Logical pages
# ---------------------------------------------------------------------------


def split_text_blocks(text: str, *, size: int = _TEXT_PAGE_CHARS) -> list[str]:
    """Split long text into blocks at paragraph boundaries (one block per reading step)."""
    text = text.strip()
    if not text:
        return []
    blocks: list[str] = []
    current: list[str] = []
    length = 0
    for para in re.split(r"\n\s*\n|\n", text):
        para = para.strip()
        if not para:
            continue
        if current and length + len(para) > size:
            blocks.append("\n".join(current))
            current, length = [], 0
        current.append(para)
        length += len(para) + 1
    if current:
        blocks.append("\n".join(current))
    return blocks


def logical_pages(
    detected_format: str, data: bytes, *, pdf_page_count: int | None
) -> list[PageSource]:
    """Ordered logical pages for a stored, sanitised file."""
    if detected_format in ("jpeg", "png", "webp"):
        return [PageSource("image", 0, "Photo")]
    if detected_format == "pdf":
        try:
            count = len(_open_pdf(data).pages)
        except DocumentError:
            # Unusual PDF the page splitter cannot parse (already checked for scripts): read whole.
            return [PageSource("pdf_whole", 0, "PDF")]
        return [PageSource("pdf_page", i, f"PDF page {i + 1}") for i in range(count)]
    if detected_format == "docx":
        content = read_docx(data)
        pages = [
            PageSource("docx_text", i, f"Word text part {i + 1}")
            for i, _ in enumerate(split_text_blocks(content.text))
        ]
        pages += [
            PageSource("docx_image", i, f"Word picture {i + 1}") for i in range(len(content.images))
        ]
        return pages
    if detected_format == "txt":
        text = decode_plain_text(data) or ""
        return [
            PageSource("text", i, f"Text part {i + 1}")
            for i, _ in enumerate(split_text_blocks(text))
        ]
    return []


@dataclass(frozen=True, slots=True)
class PagePayload:
    """What the reader gets for one logical page: either media bytes or text."""

    mime_type: str | None
    media: bytes | None
    text: str | None


def page_payload(
    detected_format: str, data: bytes, source: PageSource, mime_type: str
) -> PagePayload:
    """Materialise one logical page from the stored file."""
    if source.kind == "image":
        return PagePayload(mime_type, data, None)
    if source.kind == "pdf_page":
        text = pdf_page_text(data, source.index)
        return PagePayload("application/pdf", pdf_single_page(data, source.index), text or None)
    if source.kind == "pdf_whole":
        from src.modules.homework.file_security import extract_pdf_embedded_text

        return PagePayload("application/pdf", data, extract_pdf_embedded_text(data) or None)
    if source.kind == "docx_text":
        blocks = split_text_blocks(read_docx(data).text)
        return PagePayload(None, None, blocks[source.index] if source.index < len(blocks) else "")
    if source.kind == "docx_image":
        images = read_docx(data).images
        if source.index >= len(images):
            raise DocumentError("PAGE_NOT_FOUND", "That picture no longer exists in the file.")
        mime, blob = images[source.index]
        # Pictures pasted into Word can carry EXIF (e.g. GPS); strip it before any AI call.
        from src.modules.homework.file_security import strip_jpeg_metadata, strip_png_metadata

        if mime == "image/jpeg":
            blob, _ = strip_jpeg_metadata(blob)
        elif mime == "image/png":
            blob, _ = strip_png_metadata(blob)
        return PagePayload(mime, blob, None)
    if source.kind == "text":
        blocks = split_text_blocks(decode_plain_text(data) or "")
        return PagePayload(None, None, blocks[source.index] if source.index < len(blocks) else "")
    raise DocumentError("PAGE_NOT_FOUND", "Unknown page type.")
