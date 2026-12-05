"""Unit tests: Word/text/PDF handling, question splitting and question-by-question marking."""

from __future__ import annotations

import asyncio
import io
import json
import re
import zipfile
from typing import Any

import pytest
from src.core.config import Settings
from src.modules.ai.public import ProviderInvocationRequest, ProviderInvocationResult
from src.modules.homework.documents import (
    DocumentError,
    logical_pages,
    page_payload,
    read_docx,
    sanitize_pdf,
    split_text_blocks,
)
from src.modules.homework.file_security import FileValidationError, validate_and_sanitize_upload
from src.modules.homework.multi_evaluator import evaluate_questions, merge_page_items
from src.modules.homework.ocr import HomeworkOcrPipeline, normalize_items, split_into_questions

W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"


def _docx(
    paragraphs: list[str], *, image: bytes | None = None, extra: dict[str, bytes] | None = None
) -> bytes:
    body = "".join(f'<w:p><w:r><w:t xml:space="preserve">{p}</w:t></w:r></w:p>' for p in paragraphs)
    if image is not None:
        body += (
            "<w:p><w:r><w:drawing>"
            '<a:blip xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" '
            'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" '
            'r:embed="rId5"/></w:drawing></w:r></w:p>'
        )
    doc = f'<?xml version="1.0"?><w:document xmlns:w="{W}"><w:body>{body}</w:body></w:document>'
    rels = (
        '<?xml version="1.0"?>'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        '<Relationship Id="rId5" Type="image" Target="media/image1.png"/></Relationships>'
    )
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as zf:
        zf.writestr("[Content_Types].xml", '<?xml version="1.0"?><Types/>')
        zf.writestr("word/document.xml", doc)
        zf.writestr("word/_rels/document.xml.rels", rels)
        if image is not None:
            zf.writestr("word/media/image1.png", image)
        for name, data in (extra or {}).items():
            zf.writestr(name, data)
    return buf.getvalue()


def _png(size: int = 8000) -> bytes:
    # Signature + IHDR/IEND framing is enough for sniffing; padding passes the icon filter.
    import struct
    import zlib

    def chunk(t: bytes, d: bytes) -> bytes:
        return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)

    raw = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", 1, 1, 8, 2, 0, 0, 0))
    raw += chunk(b"IDAT", zlib.compress(b"\x00\xff\x00\x00") + b"\x00" * size)
    return raw + chunk(b"IEND", b"")


def _real_pdf(pages: int) -> bytes:
    from pypdf import PdfWriter

    w = PdfWriter()
    for _ in range(pages):
        w.add_blank_page(width=100, height=100)
    out = io.BytesIO()
    w.write(out)
    return out.getvalue()


def _validate(name: str, data: bytes, ctype: str | None = None):  # type: ignore[no-untyped-def]
    return validate_and_sanitize_upload(
        filename=name,
        raw_bytes=data,
        declared_content_type=ctype,
        max_file_bytes=10_000_000,
        max_pdf_pages=40,
        page_index=1,
    )


# --- Formats ---------------------------------------------------------------


def test_docx_text_and_pictures_become_logical_pages() -> None:
    data = _docx(["1. Solve 2x = 8", "Ans: x = 4", "2. Define force."], image=_png())
    vf = _validate("hw.docx", data, "application/octet-stream")
    assert vf.detected_format == "docx"
    content = read_docx(vf.sanitized_bytes)
    assert "Solve 2x = 8" in content.text and len(content.images) == 1
    pages = logical_pages("docx", vf.sanitized_bytes, pdf_page_count=None)
    assert [p.kind for p in pages] == ["docx_text", "docx_image"]
    text_payload = page_payload("docx", vf.sanitized_bytes, pages[0], vf.mime_type)
    assert text_payload.media is None and "Define force" in (text_payload.text or "")
    img_payload = page_payload("docx", vf.sanitized_bytes, pages[1], vf.mime_type)
    assert img_payload.mime_type == "image/png" and img_payload.media


def test_docx_with_macros_dtd_or_legacy_doc_is_refused() -> None:
    with pytest.raises(FileValidationError) as macro:
        _validate("m.docx", _docx(["x"], extra={"word/vbaProject.bin": b"evil"}))
    assert macro.value.code == "UNSAFE_DOCX"

    bomb = _docx(["x"])
    buf = io.BytesIO()
    with zipfile.ZipFile(io.BytesIO(bomb)) as src, zipfile.ZipFile(buf, "w") as dst:
        for item in src.infolist():
            payload = src.read(item.filename)
            if item.filename == "word/document.xml":
                payload = (
                    b'<?xml version="1.0"?><!DOCTYPE x [<!ENTITY a "aaaa">]>'
                    + payload.split(b"?>", 1)[1]
                )
            dst.writestr(item.filename, payload)
    with pytest.raises(FileValidationError) as dtd:
        _validate("dtd.docx", buf.getvalue())
    assert dtd.value.code == "UNSAFE_DOCX"

    with pytest.raises(FileValidationError) as legacy:
        _validate("old.doc", b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1" + b"\x00" * 600)
    assert legacy.value.code == "UNSUPPORTED_FILE_FORMAT"
    assert ".docx or PDF" in legacy.value.message


def test_plain_text_files_are_accepted_only_when_declared_as_text() -> None:
    vf = _validate("answers.txt", b"Q1. 2+2?\nAns: 4\n", "text/plain")
    assert vf.detected_format == "txt"
    with pytest.raises(FileValidationError):
        _validate("random.bin", b"just some bytes that are not declared text at all")


def test_pdf_pages_split_one_per_logical_page_and_page_cap() -> None:
    cleaned, count, _warnings = sanitize_pdf(_real_pdf(3), max_pages=40)
    assert count == 3
    pages = logical_pages("pdf", cleaned, pdf_page_count=count)
    assert [p.label for p in pages] == ["PDF page 1", "PDF page 2", "PDF page 3"]
    single = page_payload("pdf", cleaned, pages[1], "application/pdf")
    from pypdf import PdfReader

    assert len(PdfReader(io.BytesIO(single.media or b"")).pages) == 1
    with pytest.raises(DocumentError) as cap:
        sanitize_pdf(_real_pdf(5), max_pages=4)
    assert cap.value.code == "PDF_PAGE_LIMIT_EXCEEDED"


def test_long_text_is_split_into_blocks_at_paragraphs() -> None:
    text = "\n".join(f"{i}. " + "word " * 60 for i in range(1, 60))
    blocks = split_text_blocks(text, size=2000)
    assert len(blocks) > 1 and all(len(b) <= 2400 for b in blocks)
    assert "".join(blocks).count(". word") == 59


# --- Question splitting -----------------------------------------------------


def test_rule_based_question_splitter() -> None:
    items = split_into_questions(
        "Q1. Solve 2x + 3 = 7\nAns: 2x = 4\nx = 2\n2) What is the SI unit of force?\n"
        "Answer: Newton\nQuestion 3: Balance H2 + O2 -> H2O\n"
    )
    assert [i["label"] for i in items] == ["1", "2", "3"]
    assert items[0]["student_answer"] == "2x = 4\nx = 2"
    assert items[1]["question"].startswith("What is the SI unit")
    assert items[2]["student_answer"] == ""


def test_normalize_items_drops_empty_and_scrubs() -> None:
    raw = [{"label": "1", "question": "Q?", "student_answer": "A"}, {"label": "2"}, "junk"]
    assert normalize_items(raw) == [
        {"label": "1", "question": "Q?", "student_answer": "A", "continues_previous": False}
    ]


def test_merge_handles_page_continuation_and_separate_answer_sheets() -> None:
    pages = [
        (
            1,
            [
                {
                    "label": "1",
                    "question": "Solve x+1=3",
                    "student_answer": "",
                    "continues_previous": False,
                },
                {
                    "label": "2",
                    "question": "Define speed",
                    "student_answer": "",
                    "continues_previous": False,
                },
            ],
        ),
        (
            2,
            [
                {
                    "label": "1",
                    "question": "",
                    "student_answer": "x = 2",
                    "continues_previous": False,
                },
                {
                    "label": "2",
                    "question": "",
                    "student_answer": "Speed is distance",
                    "continues_previous": False,
                },
            ],
        ),
        (
            3,
            [
                {
                    "label": "",
                    "question": "",
                    "student_answer": "per unit time",
                    "continues_previous": True,
                },
                {
                    "label": "Q3",
                    "question": "Name a gas",
                    "student_answer": "Oxygen",
                    "continues_previous": False,
                },
            ],
        ),
    ]
    items, dropped = merge_page_items(pages, max_questions=60)
    assert dropped == 0
    assert [(i.label, i.student_answer) for i in items] == [
        ("1", "x = 2"),
        ("2", "Speed is distance\nper unit time"),
        ("Q3", "Oxygen"),
    ]
    assert items[1].pages == [1, 2, 3]
    capped, dropped = merge_page_items(pages, max_questions=2)
    assert len(capped) == 2 and dropped == 1


# --- Marking ----------------------------------------------------------------


class _MarkingGateway:
    """Marks by id from a canned table; can simulate a busy provider for some batches."""

    def __init__(self, table: dict[int, dict[str, Any]], fail_ids: set[int] | None = None) -> None:
        self.table = table
        self.fail_ids = fail_ids or set()
        self.calls: list[list[int]] = []

    async def invoke_or_fallback(
        self, req: ProviderInvocationRequest, preferred_provider: str = "auto"
    ) -> tuple[ProviderInvocationResult | None, list[str]]:
        m = re.search(
            r"<UNTRUSTED_STUDENT_HOMEWORK>\n(.*)\n</UNTRUSTED_STUDENT_HOMEWORK>",
            req.user_prompt,
            re.S,
        )
        if not m:
            return None, ["not a marking call"]
        batch = json.loads(m.group(1))
        ids = [b["id"] for b in batch]
        self.calls.append(ids)
        if any(i in self.fail_ids for i in ids):
            return None, ["gemini: HTTP 429 quota"]
        results = [{"id": i, **self.table[i]} for i in ids if i in self.table]
        return (
            ProviderInvocationResult(
                provider="gemini",
                model_id="gemini-test",
                raw_text="{}",
                parsed_json={"results": results},
                tokens_in=10,
                tokens_out=10,
                latency_ms=5,
                is_fallback=False,
            ),
            [],
        )


def _items(n: int):  # type: ignore[no-untyped-def]
    pages = [
        (
            1,
            [
                {
                    "label": str(i),
                    "question": f"What is {i} + {i}?",
                    "student_answer": str(i * 2 if i % 3 else i),
                    "continues_previous": False,
                }
                for i in range(1, n + 1)
            ],
        )
    ]
    return merge_page_items(pages, max_questions=60)[0]


def test_every_question_is_marked_in_batches_with_hidden_answers_in_hints() -> None:
    settings = Settings(homework_eval_batch_size=4, homework_eval_concurrency=2)
    table = {
        i: (
            {
                "status": "correct",
                "score": 1,
                "feedback": "Good.",
                "mistakes": [],
                "hint": "",
                "correct_answer": str(i * 2),
                "solution_markdown": f"{i}+{i}={i * 2}",
                "confidence": 0.9,
            }
            if i % 3
            else {
                "status": "incorrect",
                "score": 0,
                "feedback": "Not quite.",
                "mistakes": [{"category": "made_up", "summary": "Added once only"}],
                "hint": f"Add {i} to itself; the answer is {i * 2}",
                "correct_answer": str(i * 2),
                "solution_markdown": "...",
                "confidence": 0.8,
            }
        )
        for i in range(1, 11)
    }
    gw = _MarkingGateway(table)
    multi = asyncio.run(
        evaluate_questions(
            _items(10),
            combined_text="",
            selected_subject="mathematics",
            ocr_avg_confidence=0.9,
            settings=settings,
            ai_gateway=gw,
        )  # type: ignore[arg-type]
    )
    assert sorted(len(c) for c in gw.calls) == [2, 4, 4]
    assert len(multi.results) == 10
    statuses = [r["status"] for r in multi.results]
    assert statuses.count("correct") == 7 and statuses.count("incorrect") == 3
    wrong = next(r for r in multi.results if r["label"] == "3")
    assert "6" not in re.sub(r"\b3\b", "", wrong["hint"])  # answer removed from the hint
    assert wrong["mistakes"][0]["category"] == "algebra"  # invalid category remapped
    assert multi.draft.overall_status == "partially_correct"
    assert "7 out of 10" in multi.draft.feedback_summary
    assert "Q3" in multi.draft.hints[0].content_markdown


def test_unmarked_questions_are_reported_honestly_when_ai_is_busy() -> None:
    settings = Settings(
        homework_eval_batch_size=5, homework_eval_concurrency=2, homework_eval_retry_wait_seconds=0
    )
    table = {
        i: {
            "status": "correct",
            "score": 1,
            "feedback": "ok",
            "correct_answer": "x",
            "solution_markdown": "",
            "hint": "",
            "mistakes": [],
        }
        for i in range(1, 11)
    }
    gw = _MarkingGateway(table, fail_ids={7})
    multi = asyncio.run(
        evaluate_questions(
            _items(10),
            combined_text="",
            selected_subject="mathematics",
            ocr_avg_confidence=0.9,
            settings=settings,
            ai_gateway=gw,
        )  # type: ignore[arg-type]
    )
    statuses = [r["status"] for r in multi.results]
    assert statuses.count("not_marked") == 5
    assert all(r["score"] is None for r in multi.results if r["status"] == "not_marked")
    assert "could not be marked right now" in multi.draft.feedback_summary


def test_ocr_pipeline_reads_typed_text_pages_without_vision() -> None:
    from src.modules.homework.documents import PagePayload

    class _NoAI:
        async def invoke_or_fallback(self, req, preferred_provider="auto"):  # type: ignore[no-untyped-def]
            return None, []

    pipe = HomeworkOcrPipeline(Settings(), ai_gateway=_NoAI())  # type: ignore[arg-type]
    out = asyncio.run(
        pipe.read_page(
            payload=PagePayload(None, None, "1. 3+3?\nAns: 6\n2. 4+4?\nAns: 8"), page_no=1
        )
    )
    assert out.ocr_provider == "document_text" and out.segmentation == "rules"
    assert [i["student_answer"] for i in out.items] == ["6", "8"]


def test_two_files_numbered_1_2_3_are_not_mixed_up() -> None:
    """Regression from the live check: a maths PDF and an English .docx both used 1, 2, 3."""
    pdf_page = [
        {"label": "Q1", "question": "Solve 3x+5=20", "student_answer": "x = 5"},
        {"label": "Q2", "question": "Find 2^5", "student_answer": "10"},
    ]
    docx_page = [
        {
            "label": "",
            "question": "English Homework",
            "student_answer": "",
            "continues_previous": True,
        },
        {
            "label": "1",
            "question": "Change into passive voice",
            "student_answer": "A letter is written",
        },
        {"label": "2", "question": "Antonym of ancient", "student_answer": "old"},
    ]
    items, _ = merge_page_items([(1, pdf_page, "pdf"), (2, docx_page, "docx")], max_questions=60)
    assert [i.question for i in items] == [
        "Solve 3x+5=20",
        "Find 2^5",
        "Change into passive voice",
        "Antonym of ancient",
    ]
    assert items[0].student_answer == "x = 5"
    assert len({i.label for i in items}) == len(items)  # labels made unique


def test_recheck_reuses_marked_questions_and_only_marks_the_rest() -> None:
    settings = Settings(homework_eval_batch_size=10, homework_eval_retry_wait_seconds=0)
    table = {i: {"status": "correct", "score": 1, "feedback": "ok"} for i in range(1, 5)}
    gw = _MarkingGateway(table)
    items = _items(4)
    previous = [
        {
            "number": 1,
            "label": "1",
            "subject": "mathematics",
            "question": items[0].question,
            "student_answer": items[0].student_answer,
            "status": "incorrect",
            "score": 0.0,
            "feedback": "kept",
            "mistakes": [],
        },
        {
            "number": 2,
            "label": "2",
            "subject": "mathematics",
            "question": items[1].question,
            "student_answer": items[1].student_answer,
            "status": "not_marked",
            "score": None,
            "feedback": "busy",
            "mistakes": [],
        },
    ]
    multi = asyncio.run(
        evaluate_questions(
            items,
            combined_text="",
            selected_subject="mathematics",
            ocr_avg_confidence=0.9,
            settings=settings,
            ai_gateway=gw,  # type: ignore[arg-type]
            previous_results=previous,
        )
    )
    assert gw.calls == [[2, 3, 4]]
    assert multi.results[0]["feedback"] == "kept"
    assert multi.results[1]["status"] == "correct"


def test_busy_marker_batch_is_retried_once_after_a_wait() -> None:
    settings = Settings(homework_eval_batch_size=10, homework_eval_retry_wait_seconds=0.01)
    table = {i: {"status": "correct", "score": 1, "feedback": "ok"} for i in range(1, 3)}

    class _BusyOnce(_MarkingGateway):
        def __init__(self) -> None:
            super().__init__(table)
            self.failed = False

        async def invoke_or_fallback(self, req, preferred_provider="auto"):  # type: ignore[no-untyped-def]
            if not self.failed:
                self.failed = True
                return None, ["gemini: HTTP 429 quota"]
            return await super().invoke_or_fallback(req, preferred_provider)

    multi = asyncio.run(
        evaluate_questions(
            _items(2),
            combined_text="",
            selected_subject="mathematics",
            ocr_avg_confidence=0.9,
            settings=settings,
            ai_gateway=_BusyOnce(),  # type: ignore[arg-type]
        )
    )
    assert [r["status"] for r in multi.results] == ["correct", "correct"]


def test_adobe_scan_style_page_attachments_are_removed() -> None:
    """Adobe Scan adds an auto-print script and a JSON file attached to every page (/AF)."""
    from pypdf import PdfWriter
    from pypdf.generic import (
        ArrayObject,
        DecodedStreamObject,
        DictionaryObject,
        NameObject,
        TextStringObject,
    )

    w = PdfWriter()
    for _ in range(2):
        w.add_blank_page(width=100, height=100)
    for page in w.pages:
        blob = DecodedStreamObject()
        blob.set_data(b'{"type": "Document"}')
        blob[NameObject("/Type")] = NameObject("/EmbeddedFile")
        spec = DictionaryObject(
            {
                NameObject("/Type"): NameObject("/Filespec"),
                NameObject("/F"): TextStringObject("pageEntities.json"),
                NameObject("/EF"): DictionaryObject({NameObject("/F"): w._add_object(blob)}),
            }
        )
        page[NameObject("/AF")] = ArrayObject([w._add_object(spec)])
    w._root_object[NameObject("/OpenAction")] = DictionaryObject(
        {
            NameObject("/S"): NameObject("/JavaScript"),
            NameObject("/JS"): TextStringObject("this.print();"),
        }
    )
    out = io.BytesIO()
    w.write(out)
    raw = out.getvalue()
    assert b"/EmbeddedFile" in raw and b"/OpenAction" in raw

    cleaned, count, warnings = sanitize_pdf(raw, max_pages=40)
    assert count == 2 and warnings
    for token in (b"/EmbeddedFile", b"/OpenAction", b"/JavaScript"):
        assert token not in cleaned


@pytest.mark.parametrize(
    ("subject", "question", "answer", "expected"),
    [
        ("mathematics", "Find the value of 2^5", "2^5 = 10", "incorrect"),
        ("mathematics", "Find the value of 2^5", "2^5 = 32", "correct"),
        ("mathematics", "Solve 3x + 5 = 20", "3x = 15, x = 5", "correct"),
        ("mathematics", "Solve 4(x-2)=12", "x = 4", "incorrect"),
        ("mathematics", "Solve 2x + 4 = 10", "2x = 14\nx = 7", "incorrect"),
        ("chemistry", "Balance: H2 + O2 -> H2O", "H2 + O2 -> 2H2O", "incorrect"),
        ("chemistry", "Balance: H2 + O2 -> H2O", "2H2 + O2 -> 2H2O", "correct"),
        # Not checkable reliably without AI: no verdict rather than a wrong one.
        ("mathematics", "Solve x^2 - 5x + 6 = 0", "(x-2)(x-3)=0 so x = 2 or x = 3", None),
        ("mathematics", "Area of a circle of radius 7 cm (pi = 22/7)", "area = 154 cm^2", None),
    ],
)
def test_rule_fallback_only_gives_trustworthy_verdicts(
    subject: str, question: str, answer: str, expected: str | None
) -> None:
    from src.modules.homework.multi_evaluator import _verify_one

    assert (_verify_one(subject, question, answer).get("rules") or {}).get("status") == expected  # type: ignore[arg-type]


def test_page_titles_are_not_counted_as_questions() -> None:
    page = [
        {"label": "", "question": "Class 9 Maths Worksheet", "student_answer": ""},
        {"label": "Q1", "question": "Solve 3x+5=20", "student_answer": "x = 5"},
        {"label": "", "question": "Explain photosynthesis", "student_answer": ""},
    ]
    items, _ = merge_page_items([(1, page, "f")], max_questions=60)
    assert [i.question for i in items] == ["Solve 3x+5=20", "Explain photosynthesis"]
    assert items[0].label == "Q1"
