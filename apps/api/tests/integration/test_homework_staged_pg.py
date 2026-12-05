"""PostgreSQL integration: staged homework flow (chunked upload -> pages -> question marking)."""

from __future__ import annotations

import io
import zipfile
from pathlib import Path

from httpx import ASGITransport, AsyncClient
from src.core.config import Settings
from src.main import create_app

from tests.conftest import StubCheck
from tests.integration.test_phase1_e2e_pg import pg18_database_url  # noqa: F401

W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"


def _docx(paragraphs: list[str], padding: int = 0) -> bytes:
    body = "".join(f'<w:p><w:r><w:t xml:space="preserve">{p}</w:t></w:r></w:p>' for p in paragraphs)
    doc = f'<?xml version="1.0"?><w:document xmlns:w="{W}"><w:body>{body}</w:body></w:document>'
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_STORED) as zf:
        zf.writestr("[Content_Types].xml", '<?xml version="1.0"?><Types/>')
        zf.writestr("word/document.xml", doc)
        if padding:
            zf.writestr("docProps/padding.bin", bytes(range(256)) * (padding // 256))
    return buf.getvalue()


def _pdf(pages: int) -> bytes:
    from pypdf import PdfWriter

    w = PdfWriter()
    for _ in range(pages):
        w.add_blank_page(width=100, height=100)
    out = io.BytesIO()
    w.write(out)
    return out.getvalue()


async def _token(client: AsyncClient, email: str) -> str:
    resp = await client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "password": "StudentPass!123",
            "display_name": "Staged Student",
            "date_of_birth_year": 2010,
            "role": "student",
        },
    )
    assert resp.status_code == 201, resp.text
    return str(resp.json()["access_token"])


async def _upload(
    client: AsyncClient, headers: dict[str, str], name: str, data: bytes, ctype: str
) -> str:
    start = await client.post(
        "/api/v1/homework/uploads",
        headers=headers,
        json={"filename": name, "content_type": ctype, "size_bytes": len(data)},
    )
    assert start.status_code == 201, start.text
    info = start.json()
    size = info["chunk_size"]
    for i in range(info["chunk_count"]):
        put = await client.put(
            f"/api/v1/homework/uploads/{info['upload_id']}/chunks/{i}",
            headers={**headers, "Content-Type": "application/octet-stream"},
            content=data[i * size : (i + 1) * size],
        )
        assert put.status_code == 200, put.text
    return str(info["upload_id"])


async def test_staged_upload_pages_and_question_marking(
    pg18_database_url: str,  # noqa: F811
    tmp_path: Path,
) -> None:
    settings = Settings(
        database_url=pg18_database_url,
        jwt_secret_key="homework-staged-integration-secret-32-chars!!",
        storage_local_dir=str(tmp_path / "private_storage"),
        homework_ocr_provider="auto",
        homework_upload_chunk_bytes=64 * 1024,
    )
    app = create_app(settings_override=settings)
    transport = ASGITransport(app=app)

    async with app.router.lifespan_context(app):
        app.state.redis = StubCheck(healthy=True)  # type: ignore[assignment]
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            me = {"Authorization": f"Bearer {await _token(client, 'staged.a@example.com')}"}
            other = {"Authorization": f"Bearer {await _token(client, 'staged.b@example.com')}"}

            docx = _docx(
                [
                    "Q1. Solve 2x + 4 = 10",
                    "Ans: 2x = 6",
                    "x = 3",
                    "Q2. Solve 3x - 3 = 9",
                    "Ans: 3x = 6",
                    "x = 2",
                    "Q3. What is the SI unit of force?",
                ],
                padding=150 * 1024,
            )
            pdf = _pdf(2)

            # 1. Chunked upload (docx is ~150 KB -> 3 chunks of 64 KB)
            docx_id = await _upload(client, me, "worksheet.docx", docx, "application/octet-stream")

            # Another student cannot touch this upload
            stolen = await client.put(
                f"/api/v1/homework/uploads/{docx_id}/chunks/0",
                headers={**other, "Content-Type": "application/octet-stream"},
                content=docx[: 64 * 1024],
            )
            assert stolen.status_code == 404

            # Wrong chunk size is rejected
            pdf_start = await client.post(
                "/api/v1/homework/uploads",
                headers=me,
                json={
                    "filename": "scan.pdf",
                    "content_type": "application/pdf",
                    "size_bytes": len(pdf),
                },
            )
            pdf_upload = pdf_start.json()["upload_id"]
            bad = await client.put(
                f"/api/v1/homework/uploads/{pdf_upload}/chunks/0",
                headers={**me, "Content-Type": "application/octet-stream"},
                content=pdf[:10],
            )
            assert bad.status_code == 400

            # Submitting before the upload finished is refused
            early = await client.post(
                "/api/v1/homework/submissions/staged",
                headers=me,
                json={"upload_ids": [docx_id, pdf_upload], "title": "Worksheet"},
            )
            assert early.status_code == 409
            assert early.json()["error"]["code"] == "UPLOAD_INCOMPLETE"

            ok = await client.put(
                f"/api/v1/homework/uploads/{pdf_upload}/chunks/0",
                headers={**me, "Content-Type": "application/octet-stream"},
                content=pdf,
            )
            assert ok.status_code == 200

            # Over the 10 MB total limit is refused up front
            big = await client.post(
                "/api/v1/homework/uploads",
                headers=me,
                json={"filename": "big.pdf", "size_bytes": 11 * 1024 * 1024},
            )
            assert big.status_code == 413

            # 2. Create the submission: 1 Word text part + 2 PDF pages, all pending
            created = await client.post(
                "/api/v1/homework/submissions/staged",
                headers=me,
                json={
                    "upload_ids": [docx_id, pdf_upload],
                    "title": "Worksheet",
                    "selected_subject": "auto",
                },
            )
            assert created.status_code == 201, created.text
            detail = created.json()
            sub_id = detail["id"]
            assert len(detail["files"]) == 2
            assert [p["read_status"] for p in detail["ocr_pages"]] == ["pending"] * 3
            assert detail["ocr_pages"][1]["source_label"].endswith("PDF page 1")

            # Upload ids cannot be reused
            again = await client.post(
                "/api/v1/homework/submissions/staged",
                headers=me,
                json={"upload_ids": [docx_id], "title": "Again"},
            )
            assert again.status_code == 410

            # 3. Marking before pages are read is refused
            early_eval = await client.post(
                f"/api/v1/homework/submissions/{sub_id}/evaluate", headers=me
            )
            assert early_eval.status_code == 409
            assert early_eval.json()["error"]["details"]["pending_pages"] == [1, 2, 3]

            # Another student cannot read pages
            other_read = await client.post(
                f"/api/v1/homework/submissions/{sub_id}/pages/1/read", headers=other
            )
            assert other_read.status_code == 403

            # 4. Read each page (no AI keys in tests: Word text is split by rules,
            #    blank PDF pages honestly come back empty and needing review)
            page1 = await client.post(
                f"/api/v1/homework/submissions/{sub_id}/pages/1/read", headers=me
            )
            assert page1.status_code == 200, page1.text
            assert page1.json()["read_status"] == "done"
            assert page1.json()["question_count"] == 3
            for n in (2, 3):
                pg = await client.post(
                    f"/api/v1/homework/submissions/{sub_id}/pages/{n}/read", headers=me
                )
                assert pg.status_code == 200, pg.text
                assert pg.json()["extracted_text"] == ""
                assert pg.json()["needs_review"] is True

            # 5. Mark every question
            marked = await client.post(
                f"/api/v1/homework/submissions/{sub_id}/evaluate", headers=me
            )
            assert marked.status_code == 200, marked.text
            ev = marked.json()["latest_evaluation"]
            assert ev["questions_total"] == 3
            by_label = {q["label"]: q for q in ev["question_results"]}
            assert by_label["1"]["status"] == "correct"
            assert by_label["1"]["marked_by"] == "rules"
            assert by_label["2"]["status"] == "incorrect"
            assert by_label["3"]["status"] == "unanswered"
            # Answers and worked solutions stay hidden until revealed
            assert all(q["solution_markdown"] is None for q in ev["question_results"])
            assert all(q["correct_answer"] is None for q in ev["question_results"])

            # 6. Fix a page by typing it, re-mark: a new attempt
            fixed = await client.patch(
                f"/api/v1/homework/submissions/{sub_id}/ocr",
                headers=me,
                json={
                    "pages": [
                        {
                            "page_no": 2,
                            "corrected_text": "Q3. What is the SI unit of force?\nAns: newton",
                        }
                    ],
                    "re_evaluate": True,
                },
            )
            assert fixed.status_code == 200, fixed.text
            ev2 = fixed.json()["latest_evaluation"]
            assert ev2["attempt_no"] == 2
            assert {q["label"]: q for q in ev2["question_results"]}["3"][
                "student_answer"
            ] == "newton"

            # 7. Reveal shows worked solutions
            reveal = await client.post(
                f"/api/v1/homework/submissions/{sub_id}/solution/reveal",
                headers=me,
                json={"confirm_reveal": True},
            )
            assert reveal.status_code == 200
            got = await client.get(f"/api/v1/homework/submissions/{sub_id}", headers=me)
            latest = got.json()["latest_evaluation"]
            assert latest["solution_revealed"] is True
            # Without an AI provider no worked solutions are invented; the summary says so.
            assert latest["complete_solution_markdown"]
