"""Service layer for Phase 6 Homework AI (F-029): uploads, OCR, evaluation, hints & retries."""

from __future__ import annotations

import asyncio
import hashlib
import re
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID, uuid4

from fastapi import status
from sqlalchemy import desc, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.auth_context import AuthenticatedUser, write_audit_log
from src.core.config import Settings
from src.core.errors import AppError
from src.core.outbox import OutboxEvent
from src.core.storage import get_private_storage
from src.modules.ai.public import AIRouterGateway, scrub_pii_text
from src.modules.homework.documents import (
    DocumentError,
    PagePayload,
    PageSource,
    logical_pages,
    page_payload,
)
from src.modules.homework.evaluator import (
    EvaluationDraft,
    classify_confidence_band,
    evaluate_homework_submission,
)
from src.modules.homework.file_security import (
    FileValidationError,
    ValidatedHomeworkFile,
    build_private_homework_storage_key,
    sanitize_display_filename,
    validate_and_sanitize_upload,
)
from src.modules.homework.models import (
    HomeworkEvaluation,
    HomeworkFile,
    HomeworkOcrResult,
    HomeworkSubmission,
    HomeworkUploadSession,
)
from src.modules.homework.multi_evaluator import (
    _label_key,
    aggregate_results,
    evaluate_questions,
    merge_page_items,
)
from src.modules.homework.ocr import HomeworkOcrPipeline, PageOcrOutcome, split_into_questions
from src.modules.homework.schemas import (
    ErrorClassificationOut,
    ExtractedStepOut,
    FeedbackValidationReportOut,
    GraduatedHintOut,
    HomeworkEvaluationOut,
    HomeworkFileOut,
    HomeworkOcrPageOut,
    HomeworkRetryRequest,
    HomeworkSubjectSelection,
    HomeworkSubmissionDetailOut,
    HomeworkSubmissionSummaryOut,
    OcrCorrectionRequest,
    QuestionResultOut,
    RevisionRecommendationOut,
    StagedSubmissionRequest,
    StepEvaluationOut,
    UploadSessionCreateRequest,
    UploadSessionOut,
)
from src.modules.notifications.public import emit_in_app_notification

MAX_HINT_LEVEL = 3


def _assert_submission_access(
    submission: HomeworkSubmission | None,
    caller: AuthenticatedUser,
    *,
    require_owner: bool = False,
) -> HomeworkSubmission:
    """Enforce ownership and RBAC boundaries (parents are strictly excluded)."""
    if submission is None:
        raise AppError(
            status_code=status.HTTP_404_NOT_FOUND,
            code="HOMEWORK_SUBMISSION_NOT_FOUND",
            message="Homework submission not found.",
        )

    is_owner = submission.student_id == caller.id
    can_review = caller.has_permission("homework:review") and not require_owner

    if not is_owner and not can_review:
        raise AppError(
            status_code=status.HTTP_403_FORBIDDEN,
            code="HOMEWORK_ACCESS_DENIED",
            message="You do not have permission to access this homework submission.",
        )

    # Tenant isolation check for institutional reviewers
    if (
        not is_owner
        and submission.tenant_id is not None
        and caller.tenant_id is not None
        and submission.tenant_id != caller.tenant_id
        and not caller.has_role("platform_admin")
    ):
        raise AppError(
            status_code=status.HTTP_403_FORBIDDEN,
            code="CROSS_TENANT_ACCESS_DENIED",
            message="Cross-tenant homework access is prohibited.",
        )

    return submission


def _serialize_file(file_row: HomeworkFile) -> HomeworkFileOut:
    return HomeworkFileOut(
        id=file_row.id,
        page_no=file_row.page_no,
        original_filename=file_row.original_filename,
        mime_type=file_row.mime_type,
        detected_format=file_row.detected_format,
        size_bytes=file_row.size_bytes,
        sha256=file_row.sha256,
        exif_stripped=file_row.exif_stripped,
        pdf_page_count=file_row.pdf_page_count,
        scan_status=file_row.scan_status,
        download_url=f"/api/v1/homework/submissions/{file_row.submission_id}/files/{file_row.id}",
        created_at=file_row.created_at,
    )


def _serialize_ocr_page(row: HomeworkOcrResult) -> HomeworkOcrPageOut:
    effective = (row.student_corrected_text or row.extracted_text or "").strip()
    return HomeworkOcrPageOut(
        id=row.id,
        page_no=row.page_no,
        ocr_provider=row.ocr_provider,
        extracted_text=row.extracted_text,
        extracted_latex=row.extracted_latex,
        handwriting_detected=row.handwriting_detected,
        handwriting_supported=row.handwriting_supported,
        confidence=round(float(row.confidence), 3),
        needs_review=row.needs_review,
        student_corrected_text=row.student_corrected_text,
        effective_text=effective,
        warnings=[str(w) for w in (row.warnings_jsonb or [])],
        read_status="pending" if _is_pending(row) else "done",
        file_id=row.file_id,
        source_label=str(((row.raw_jsonb or {}).get("source") or {}).get("label") or "") or None,
        question_count=len(_page_items(row)) if not _is_pending(row) else 0,
    )


def _serialize_evaluation(row: HomeworkEvaluation) -> HomeworkEvaluationOut:
    """Serialize evaluation enforcing anti-spoiler guard (hide locked hints & unrevealed solution)."""
    all_hints = [GraduatedHintOut.model_validate(h) for h in (row.hints_jsonb or [])]
    unlocked_level = max(0, min(MAX_HINT_LEVEL, int(row.current_hint_level_unlocked)))
    unlocked_hints = [h for h in all_hints if h.level <= unlocked_level]
    max_level = max((h.level for h in all_hints), default=MAX_HINT_LEVEL)

    validation_raw = row.validation_report_jsonb or {
        "passed": True,
        "spoiler_guard_passed": True,
        "taxonomy_valid": True,
        "verifier_agreement": "not_applicable",
        "safety_passed": True,
        "confidence_adjusted": False,
        "issues": [],
    }
    return HomeworkEvaluationOut(
        id=row.id,
        attempt_no=row.attempt_no,
        subject_area=row.subject_area,  # type: ignore[arg-type]
        detected_question=row.detected_question,
        student_work_summary=row.student_work_summary,
        extracted_steps=[
            ExtractedStepOut.model_validate(s) for s in (row.extracted_steps_jsonb or [])
        ],
        step_evaluations=[
            StepEvaluationOut.model_validate(s) for s in (row.step_evaluations_jsonb or [])
        ],
        error_classifications=[
            ErrorClassificationOut.model_validate(e)
            for e in (row.error_classifications_jsonb or [])
        ],
        overall_status=row.overall_status,  # type: ignore[arg-type]
        feedback_summary=row.feedback_summary,
        strengths=[str(s) for s in (row.strengths_jsonb or [])],
        unlocked_hints=unlocked_hints,
        current_hint_level_unlocked=unlocked_level,
        max_hint_level=max_level,
        has_more_hints=unlocked_level < max_level,
        solution_revealed=bool(row.solution_revealed),
        complete_solution_markdown=row.complete_solution_markdown
        if row.solution_revealed
        else None,
        verifier_results=dict(row.verifier_results_jsonb or {}),
        validation_report=FeedbackValidationReportOut.model_validate(validation_raw),
        revision_recommendations=[
            RevisionRecommendationOut.model_validate(r)
            for r in (row.revision_recommendations_jsonb or [])
        ],
        confidence=round(float(row.confidence), 3),
        confidence_band=row.confidence_band,  # type: ignore[arg-type]
        provider_used=row.provider_used,
        model_id=row.model_id,
        is_fallback=bool(row.is_fallback),
        safety_verdict=row.safety_verdict,
        created_at=row.created_at,
        question_results=_serialize_question_results(row),
        questions_total=len(row.question_results_jsonb or []),
        questions_marked=sum(
            1 for q in (row.question_results_jsonb or []) if q.get("status") != "not_marked"
        ),
        score_awarded=(
            round(sum(float(q.get("score") or 0) for q in row.question_results_jsonb), 2)
            if row.question_results_jsonb
            else None
        ),
    )


def _serialize_question_results(row: HomeworkEvaluation) -> list[QuestionResultOut]:
    """Per-question results; the answer and worked solution stay hidden until revealed."""
    out: list[QuestionResultOut] = []
    for q in row.question_results_jsonb or []:
        data = dict(q)
        if not row.solution_revealed:
            data["correct_answer"] = None
            data["solution_markdown"] = None
        else:
            data["correct_answer"] = data.get("correct_answer") or None
            data["solution_markdown"] = data.get("solution_markdown") or None
        try:
            out.append(QuestionResultOut.model_validate(data))
        except ValueError:
            continue
    return out


def _persist_evaluation_row(
    db: AsyncSession,
    *,
    submission_id: UUID,
    attempt_no: int,
    draft: EvaluationDraft,
    validation_report: FeedbackValidationReportOut,
) -> HomeworkEvaluation:
    """Create a HomeworkEvaluation ORM record with spoiler_guard defaults enforced."""
    eval_row = HomeworkEvaluation(
        submission_id=submission_id,
        attempt_no=attempt_no,
        subject_area=draft.subject_area,
        detected_question=draft.detected_question,
        student_work_summary=draft.student_work_summary,
        extracted_steps_jsonb=[s.model_dump(mode="json") for s in draft.extracted_steps],
        step_evaluations_jsonb=[s.model_dump(mode="json") for s in draft.step_evaluations],
        error_classifications_jsonb=[
            e.model_dump(mode="json") for e in draft.error_classifications
        ],
        overall_status=draft.overall_status,
        feedback_summary=draft.feedback_summary,
        strengths_jsonb=list(draft.strengths),
        hints_jsonb=[h.model_dump(mode="json") for h in draft.hints],
        current_hint_level_unlocked=1,
        solution_revealed=False,
        complete_solution_markdown=draft.complete_solution_markdown,
        verifier_results_jsonb=dict(draft.verifier_results),
        validation_report_jsonb=validation_report.model_dump(mode="json"),
        revision_recommendations_jsonb=[
            r.model_dump(mode="json") for r in draft.revision_recommendations
        ],
        confidence=draft.confidence,
        confidence_band=classify_confidence_band(draft.confidence),
        provider_used=draft.provider_used,
        model_id=draft.model_id,
        is_fallback=draft.is_fallback,
        safety_verdict=draft.safety_verdict,
    )
    db.add(eval_row)
    return eval_row


async def _load_submission_detail(
    db: AsyncSession,
    submission: HomeworkSubmission,
) -> HomeworkSubmissionDetailOut:
    files = list(
        (
            await db.scalars(
                select(HomeworkFile)
                .where(HomeworkFile.submission_id == submission.id)
                .order_by(HomeworkFile.page_no.asc())
            )
        ).all()
    )
    ocr_rows = list(
        (
            await db.scalars(
                select(HomeworkOcrResult)
                .where(HomeworkOcrResult.submission_id == submission.id)
                .order_by(HomeworkOcrResult.page_no.asc())
            )
        ).all()
    )
    eval_rows = list(
        (
            await db.scalars(
                select(HomeworkEvaluation)
                .where(HomeworkEvaluation.submission_id == submission.id)
                .order_by(desc(HomeworkEvaluation.attempt_no))
            )
        ).all()
    )
    serialized_evals = [_serialize_evaluation(e) for e in eval_rows]
    return HomeworkSubmissionDetailOut(
        id=submission.id,
        student_id=submission.student_id,
        title=submission.title,
        selected_subject=submission.selected_subject,  # type: ignore[arg-type]
        detected_subject=submission.detected_subject,  # type: ignore[arg-type]
        subject_confidence=submission.subject_confidence,
        exam_track=_exam_track(submission),  # type: ignore[arg-type]
        language_code=submission.language_code,
        status=submission.status,  # type: ignore[arg-type]
        page_count=submission.page_count,
        retry_count=submission.retry_count,
        needs_ocr_review=submission.needs_ocr_review,
        failure_reason=submission.failure_reason,
        files=[_serialize_file(f) for f in files],
        ocr_pages=[_serialize_ocr_page(o) for o in ocr_rows],
        latest_evaluation=serialized_evals[0] if serialized_evals else None,
        evaluation_history=serialized_evals,
        created_at=submission.created_at,
        updated_at=submission.updated_at,
    )


# ---------------------------------------------------------------------------
# Validation, storage and logical pages
# ---------------------------------------------------------------------------


@dataclass(slots=True)
class _PreparedPage:
    """One logical page ready to store: media bytes (photo / single PDF page) or typed text."""

    source: PageSource
    mime_type: str | None
    media: bytes | None
    text: str | None


def _validate_uploads(
    settings: Settings,
    uploaded_files: list[tuple[str | None, str | None, bytes]],
) -> list[tuple[ValidatedHomeworkFile, list[_PreparedPage]]]:
    """Validate every file and expand it into logical pages, enforcing all submission caps."""
    if not uploaded_files:
        raise AppError(
            status_code=status.HTTP_400_BAD_REQUEST,
            code="NO_FILES_UPLOADED",
            message="Please attach at least one photo, PDF, Word (.docx) or text file.",
        )
    if len(uploaded_files) > settings.homework_max_files:
        raise AppError(
            status_code=status.HTTP_400_BAD_REQUEST,
            code="MAX_FILES_EXCEEDED",
            message=f"You can upload at most {settings.homework_max_files} files per submission.",
        )
    total_bytes = sum(len(raw) for _, _, raw in uploaded_files)
    if total_bytes > settings.homework_max_total_bytes:
        limit_mb = round(settings.homework_max_total_bytes / (1024 * 1024), 1)
        raise AppError(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            code="TOTAL_UPLOAD_SIZE_EXCEEDED",
            message=f"All files together must be under {limit_mb} MB.",
        )

    prepared: list[tuple[ValidatedHomeworkFile, list[_PreparedPage]]] = []
    total_pages = 0
    for idx, (filename, content_type, raw_bytes) in enumerate(uploaded_files, start=1):
        try:
            vf = validate_and_sanitize_upload(
                filename=filename,
                raw_bytes=raw_bytes,
                declared_content_type=content_type,
                max_file_bytes=settings.homework_max_file_bytes,
                max_pdf_pages=settings.homework_max_pages,
                page_index=idx,
            )
            pages: list[_PreparedPage] = []
            for src in logical_pages(
                vf.detected_format, vf.sanitized_bytes, pdf_page_count=vf.pdf_page_count
            ):
                payload = page_payload(vf.detected_format, vf.sanitized_bytes, src, vf.mime_type)
                pages.append(_PreparedPage(src, payload.mime_type, payload.media, payload.text))
        except FileValidationError as exc:
            raise AppError(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                code=exc.code,
                message=exc.message,
                details={"file_index": idx},
            ) from exc
        except DocumentError as exc:
            raise AppError(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                code=exc.code,
                message=f"File {idx}: {exc.message}",
                details={"file_index": idx},
            ) from exc
        if not pages:
            raise AppError(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                code="EMPTY_DOCUMENT",
                message=f"File '{vf.original_filename}' has nothing to read.",
                details={"file_index": idx},
            )
        total_pages += len(pages)
        if total_pages > settings.homework_max_pages:
            raise AppError(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                code="TOTAL_PAGE_LIMIT_EXCEEDED",
                message=(
                    f"This homework has more than {settings.homework_max_pages} pages in total. "
                    "Split it into two submissions."
                ),
            )
        prepared.append((vf, pages))
    return prepared


_PAGE_EXT = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "application/pdf": "pdf",
}



def _exam_track(submission: HomeworkSubmission) -> str | None:
    """SAT/ACT the homework was submitted for (ADR-040), kept in the submission's metadata."""
    track = (submission.metadata_jsonb or {}).get("exam_track")
    return track if track in ("SAT", "ACT") else None

async def _create_submission_records(
    db: AsyncSession,
    *,
    settings: Settings,
    caller: AuthenticatedUser,
    prepared: list[tuple[ValidatedHomeworkFile, list[_PreparedPage]]],
    title: str,
    selected_subject: HomeworkSubjectSelection,
    language_code: str,
    manual_transcript: str | None,
    subject_id: UUID | None = None,
    chapter_id: UUID | None = None,
    concept_id: UUID | None = None,
    exam_track: str | None = None,
) -> tuple[HomeworkSubmission, list[HomeworkOcrResult]]:
    """Store files and per-page media privately; create the submission and pending page rows."""
    clean_title = scrub_pii_text(title.strip())[:200] or "Untitled Homework Submission"
    submission_id = uuid4()
    total_pages = sum(len(pages) for _, pages in prepared)
    manual_clean = scrub_pii_text(manual_transcript.strip())[:20000] if manual_transcript else None
    submission = HomeworkSubmission(
        id=submission_id,
        tenant_id=caller.tenant_id,
        student_id=caller.id,
        subject_id=subject_id,
        chapter_id=chapter_id,
        concept_id=concept_id,
        title=clean_title,
        selected_subject=selected_subject,
        language_code=(language_code or "en").strip()[:16],
        status="ocr_processing",
        page_count=total_pages,
        retry_count=0,
        needs_ocr_review=False,
        metadata_jsonb={
            "logical_page_count": total_pages,
            "file_count": len(prepared),
            "flow": "multi_question",
            **({"manual_transcript": manual_clean} if manual_clean else {}),
            **({"exam_track": exam_track} if exam_track in ("SAT", "ACT") else {}),
        },
    )
    db.add(submission)
    await db.flush()

    storage = get_private_storage(settings)
    sem = asyncio.Semaphore(6)

    async def put(key: str, data: bytes, mime: str) -> None:
        async with sem:
            await storage.put_immutable(key, data, mime)

    uploads: list[Any] = []
    ocr_rows: list[HomeworkOcrResult] = []
    page_no = 0
    for file_no, (vf, pages) in enumerate(prepared, start=1):
        storage_key = build_private_homework_storage_key(
            student_id=caller.id,
            submission_id=submission_id,
            page_no=file_no,
            sha256=vf.sha256,
            detected_format=vf.detected_format,
        )
        uploads.append(put(storage_key, vf.sanitized_bytes, vf.mime_type))
        file_row = HomeworkFile(
            submission_id=submission_id,
            page_no=file_no,
            original_filename=vf.original_filename,
            storage_key=storage_key,
            mime_type=vf.mime_type,
            detected_format=vf.detected_format,
            size_bytes=vf.size_bytes,
            sha256=vf.sha256,
            exif_stripped=vf.exif_stripped,
            pdf_page_count=vf.pdf_page_count,
            scan_status=vf.scan_status,
            validation_metadata_jsonb={
                "warnings": list(vf.warnings),
                "logical_pages": len(pages),
            },
        )
        db.add(file_row)
        await db.flush()

        for page in pages:
            page_no += 1
            page_key = None
            if page.media is not None and page.mime_type:
                digest = hashlib.sha256(page.media).hexdigest()[:16]
                ext = _PAGE_EXT.get(page.mime_type, "bin")
                page_key = (
                    f"homework/{caller.id}/{submission_id}/pages/p{page_no:03d}_{digest}.{ext}"
                )
                uploads.append(put(page_key, page.media, page.mime_type))
            label = page.source.label
            if len(prepared) > 1:
                label = f"{vf.original_filename} · {label}"
            row = HomeworkOcrResult(
                submission_id=submission_id,
                file_id=file_row.id,
                page_no=page_no,
                ocr_provider="pending",
                extracted_text="",
                extracted_latex=None,
                handwriting_detected=False,
                handwriting_supported=False,
                confidence=0.0,
                needs_review=False,
                warnings_jsonb=[],
                raw_jsonb={
                    "read_status": "pending",
                    "source": {
                        "kind": page.source.kind,
                        "index": page.source.index,
                        "label": label[:200],
                    },
                    "page_key": page_key,
                    "page_mime": page.mime_type,
                    "page_text": page.text,
                },
            )
            db.add(row)
            ocr_rows.append(row)

    await asyncio.gather(*uploads)
    await db.flush()
    return submission, ocr_rows


def _is_pending(row: HomeworkOcrResult) -> bool:
    return (row.raw_jsonb or {}).get("read_status") == "pending"


async def _read_page_outcome(
    *,
    settings: Settings,
    pipeline: HomeworkOcrPipeline,
    row: HomeworkOcrResult,
    language_code: str,
    manual_hint: str | None,
) -> PageOcrOutcome:
    """Load one stored page and read it. Never raises for content problems."""
    raw = row.raw_jsonb or {}
    try:
        media = None
        if raw.get("page_key"):
            media = await get_private_storage(settings).read(str(raw["page_key"]))
        payload = PagePayload(raw.get("page_mime"), media, raw.get("page_text"))
        return await pipeline.read_page(
            payload=payload,
            page_no=row.page_no,
            language_code=language_code,
            manual_hint_text=manual_hint,
        )
    except FileNotFoundError:
        reason = "The stored page could not be found; please upload this homework again."
    except DocumentError as exc:
        reason = exc.message
    return PageOcrOutcome(
        ocr_provider="unavailable_manual_review_required",
        extracted_text="",
        extracted_latex=None,
        handwriting_detected=False,
        handwriting_supported=False,
        confidence=0.0,
        needs_review=True,
        warnings=(reason,),
        raw_metadata={"reason": "page_unreadable"},
    )


def _apply_outcome(row: HomeworkOcrResult, outcome: PageOcrOutcome) -> None:
    row.ocr_provider = outcome.ocr_provider[:64]
    row.extracted_text = outcome.extracted_text
    row.extracted_latex = outcome.extracted_latex
    row.handwriting_detected = outcome.handwriting_detected
    row.handwriting_supported = outcome.handwriting_supported
    row.confidence = outcome.confidence
    row.needs_review = outcome.needs_review
    row.warnings_jsonb = list(outcome.warnings)
    raw = dict(row.raw_jsonb or {})
    raw.update(
        {
            "read_status": "done",
            "items": list(outcome.items),
            "segmentation": outcome.segmentation,
            "reader": outcome.raw_metadata,
        }
    )
    row.raw_jsonb = raw


def _page_items(row: HomeworkOcrResult) -> list[dict[str, Any]]:
    raw = row.raw_jsonb or {}
    if row.student_corrected_text and row.student_corrected_text.strip():
        items = raw.get("corrected_items")
        if isinstance(items, list):
            return items
        return split_into_questions(row.student_corrected_text)
    items = raw.get("items")
    if isinstance(items, list):
        return items
    return split_into_questions(row.extracted_text or "")


async def _load_ocr_rows(db: AsyncSession, submission_id: UUID) -> list[HomeworkOcrResult]:
    return list(
        (
            await db.scalars(
                select(HomeworkOcrResult)
                .where(HomeworkOcrResult.submission_id == submission_id)
                .order_by(HomeworkOcrResult.page_no.asc())
            )
        ).all()
    )


async def _evaluate_and_persist(
    db: AsyncSession,
    *,
    settings: Settings,
    submission: HomeworkSubmission,
    caller: AuthenticatedUser,
    gateway: AIRouterGateway,
    ocr_rows: list[HomeworkOcrResult],
    previous_errors: list[str] | None = None,
    attempt_no: int | None = None,
    reuse_previous: bool = False,
) -> HomeworkEvaluation:
    """Mark every question in the read pages and store a new evaluation attempt."""
    texts = [
        (r.student_corrected_text or r.extracted_text or "").strip()
        for r in ocr_rows
        if (r.student_corrected_text or r.extracted_text or "").strip()
    ]
    combined_text = "\n\n".join(texts)
    confidences = [float(r.confidence) for r in ocr_rows]
    avg_conf = round(sum(confidences) / len(confidences), 3) if confidences else 0.0

    items, dropped = merge_page_items(
        [(r.page_no, _page_items(r), str(r.file_id or "")) for r in ocr_rows],
        max_questions=settings.homework_max_questions,
    )
    previous_results: list[dict[str, Any]] | None = None
    if reuse_previous:
        prev_eval = await db.scalar(
            select(HomeworkEvaluation)
            .where(HomeworkEvaluation.submission_id == submission.id)
            .order_by(desc(HomeworkEvaluation.attempt_no))
            .limit(1)
        )
        previous_results = prev_eval.question_results_jsonb if prev_eval else None
    multi = await evaluate_questions(
        items,
        combined_text=combined_text,
        selected_subject=submission.selected_subject,  # type: ignore[arg-type]
        ocr_avg_confidence=avg_conf,
        settings=settings,
        is_minor=caller.is_minor,
        ai_gateway=gateway,
        previous_errors=previous_errors,
        dropped_questions=dropped,
        previous_results=previous_results,
        exam_track=_exam_track(submission),
    )
    draft = multi.draft

    if attempt_no is None:
        latest = await db.scalar(
            select(HomeworkEvaluation.attempt_no)
            .where(HomeworkEvaluation.submission_id == submission.id)
            .order_by(desc(HomeworkEvaluation.attempt_no))
            .limit(1)
        )
        attempt_no = (latest or 0) + 1

    submission.detected_subject = multi.subject
    submission.subject_confidence = multi.subject_confidence
    submission.needs_ocr_review = any(r.needs_review for r in ocr_rows) or (
        draft.overall_status == "unreadable_or_uncertain"
    )
    if not combined_text:
        submission.status = "needs_review"
    elif draft.overall_status == "correct":
        submission.status = "completed"
    else:
        submission.status = "feedback_ready"

    eval_row = _persist_evaluation_row(
        db,
        submission_id=submission.id,
        attempt_no=attempt_no,
        draft=draft,
        validation_report=multi.report,
    )
    eval_row.question_results_jsonb = multi.results or None

    db.add(
        OutboxEvent(
            tenant_id=caller.tenant_id,
            aggregate_type="homework_submission",
            aggregate_id=str(submission.id),
            topic="HOMEWORK_EVALUATED",
            idempotency_key=f"hw_eval:{submission.id}:attempt:{attempt_no}",
            payload_jsonb={
                "submission_id": str(submission.id),
                "student_id": str(caller.id),
                "subject_area": multi.subject,
                "overall_status": draft.overall_status,
                "error_categories": [e.category for e in draft.error_classifications],
                "attempt_no": attempt_no,
                "questions": len(multi.results),
            },
            available_at=datetime.now(UTC),
        )
    )
    write_audit_log(
        db,
        actor_id=caller.id,
        actor_role=caller.roles[0] if caller.roles else "student",
        action="homework.submission.evaluated",
        resource_type="homework_submission",
        resource_id=str(submission.id),
        tenant_id=caller.tenant_id,
        metadata={
            "attempt_no": attempt_no,
            "page_count": len(ocr_rows),
            "questions": len(multi.results),
            "detected_subject": multi.subject,
            "overall_status": draft.overall_status,
        },
    )
    if attempt_no == 1:
        await emit_in_app_notification(
            db,
            user_id=caller.id,
            tenant_id=caller.tenant_id,
            notification_type="homework_feedback",
            title=f"Homework feedback ready: {submission.title}",
            body=draft.student_work_summary[:300],
            action_url=f"/homework?submission={submission.id}",
            metadata={"submission_id": str(submission.id), "subject_area": multi.subject},
        )
    return eval_row


# ---------------------------------------------------------------------------
# One-request submission (small uploads, whiteboard modal, tests)
# ---------------------------------------------------------------------------


async def create_submission_and_evaluate(
    db: AsyncSession,
    *,
    settings: Settings,
    caller: AuthenticatedUser,
    uploaded_files: list[tuple[str | None, str | None, bytes]],
    title: str,
    selected_subject: HomeworkSubjectSelection = "auto",
    language_code: str = "en",
    manual_transcript: str | None = None,
    subject_id: UUID | None = None,
    chapter_id: UUID | None = None,
    concept_id: UUID | None = None,
    ai_gateway: AIRouterGateway | None = None,
    exam_track: str | None = None,
) -> HomeworkSubmissionDetailOut:
    """Validate, store, read every page (in parallel) and mark every question in one request."""
    prepared = _validate_uploads(settings, uploaded_files)
    submission, ocr_rows = await _create_submission_records(
        db,
        settings=settings,
        caller=caller,
        prepared=prepared,
        title=title,
        selected_subject=selected_subject,
        language_code=language_code,
        manual_transcript=manual_transcript,
        subject_id=subject_id,
        chapter_id=chapter_id,
        concept_id=concept_id,
        exam_track=exam_track,
    )
    gateway = ai_gateway or AIRouterGateway(settings)
    pipeline = HomeworkOcrPipeline(settings, ai_gateway=gateway)
    sem = asyncio.Semaphore(settings.homework_ocr_concurrency)
    manual = (submission.metadata_jsonb or {}).get("manual_transcript")

    async def read(row: HomeworkOcrResult) -> PageOcrOutcome:
        async with sem:
            return await _read_page_outcome(
                settings=settings,
                pipeline=pipeline,
                row=row,
                language_code=submission.language_code,
                manual_hint=manual if row.page_no == 1 else None,
            )

    outcomes = await asyncio.gather(*(read(r) for r in ocr_rows))
    for row, outcome in zip(ocr_rows, outcomes, strict=True):
        _apply_outcome(row, outcome)

    await _evaluate_and_persist(
        db,
        settings=settings,
        submission=submission,
        caller=caller,
        gateway=gateway,
        ocr_rows=ocr_rows,
        attempt_no=1,
    )
    await db.commit()
    await db.refresh(submission)
    return await _load_submission_detail(db, submission)


# ---------------------------------------------------------------------------
# Staged flow: chunked upload -> create -> read each page -> evaluate
# ---------------------------------------------------------------------------


def _session_out(session: HomeworkUploadSession) -> UploadSessionOut:
    return UploadSessionOut(
        upload_id=session.id,
        chunk_size=session.chunk_size,
        chunk_count=session.chunk_count,
        received_chunks=sorted(int(k) for k in (session.chunk_keys_jsonb or {})),
        expires_at=session.expires_at,
    )


async def create_upload_session(
    db: AsyncSession,
    *,
    settings: Settings,
    caller: AuthenticatedUser,
    payload: UploadSessionCreateRequest,
) -> UploadSessionOut:
    """Start uploading one file in chunks (each chunk is a separate small request)."""
    if payload.size_bytes > settings.homework_max_total_bytes:
        limit_mb = round(settings.homework_max_total_bytes / (1024 * 1024), 1)
        raise AppError(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            code="FILE_TOO_LARGE",
            message=f"Files must be under {limit_mb} MB in total.",
        )
    chunk = settings.homework_upload_chunk_bytes
    session = HomeworkUploadSession(
        student_id=caller.id,
        original_filename=sanitize_display_filename(payload.filename, fallback_index=1),
        declared_content_type=(payload.content_type or "")[:150] or None,
        size_bytes=payload.size_bytes,
        chunk_size=chunk,
        chunk_count=max(1, -(-payload.size_bytes // chunk)),
        chunk_keys_jsonb={},
        status="open",
        expires_at=datetime.now(UTC)
        + timedelta(minutes=settings.homework_upload_session_ttl_minutes),
    )
    db.add(session)
    await db.commit()
    await db.refresh(session)
    return _session_out(session)


async def _owned_open_session(
    db: AsyncSession, upload_id: UUID, caller: AuthenticatedUser
) -> HomeworkUploadSession:
    session = await db.get(HomeworkUploadSession, upload_id, with_for_update=True)
    if session is None or session.student_id != caller.id:
        raise AppError(
            status_code=status.HTTP_404_NOT_FOUND,
            code="UPLOAD_NOT_FOUND",
            message="Upload not found. Please start the upload again.",
        )
    expires = session.expires_at
    if expires.tzinfo is None:
        expires = expires.replace(tzinfo=UTC)
    if session.status != "open" or expires < datetime.now(UTC):
        raise AppError(
            status_code=status.HTTP_410_GONE,
            code="UPLOAD_EXPIRED",
            message="This upload has expired or was already used. Please upload the file again.",
        )
    return session


async def put_upload_chunk(
    db: AsyncSession,
    *,
    settings: Settings,
    caller: AuthenticatedUser,
    upload_id: UUID,
    index: int,
    data: bytes,
) -> UploadSessionOut:
    """Store one chunk privately. Re-sending a chunk replaces the earlier copy."""
    session = await _owned_open_session(db, upload_id, caller)
    if not 0 <= index < session.chunk_count:
        raise AppError(
            status_code=status.HTTP_400_BAD_REQUEST,
            code="BAD_CHUNK_INDEX",
            message="Chunk number is out of range.",
        )
    expected = (
        session.chunk_size
        if index < session.chunk_count - 1
        else session.size_bytes - session.chunk_size * (session.chunk_count - 1)
    )
    if len(data) != expected:
        raise AppError(
            status_code=status.HTTP_400_BAD_REQUEST,
            code="BAD_CHUNK_SIZE",
            message=f"Chunk {index} should be {expected} bytes but was {len(data)} bytes.",
        )
    key = f"homework-staging/{caller.id}/{session.id}/c{index:04d}_{uuid4().hex[:12]}.bin"
    await get_private_storage(settings).put_immutable(key, data, "application/octet-stream")
    keys = dict(session.chunk_keys_jsonb or {})
    old = keys.get(str(index))
    keys[str(index)] = key
    session.chunk_keys_jsonb = keys
    await db.commit()
    if old:
        await get_private_storage(settings).delete([old])
    await db.refresh(session)
    return _session_out(session)


async def create_submission_from_uploads(
    db: AsyncSession,
    *,
    settings: Settings,
    caller: AuthenticatedUser,
    payload: StagedSubmissionRequest,
) -> HomeworkSubmissionDetailOut:
    """Assemble uploaded files, validate them, store pages, and return pages to be read."""
    if len(set(payload.upload_ids)) != len(payload.upload_ids):
        raise AppError(
            status_code=status.HTTP_400_BAD_REQUEST,
            code="DUPLICATE_UPLOAD",
            message="The same upload was listed twice.",
        )
    storage = get_private_storage(settings)
    sessions: list[HomeworkUploadSession] = []
    for upload_id in payload.upload_ids:
        sessions.append(await _owned_open_session(db, upload_id, caller))

    files: list[tuple[str | None, str | None, bytes]] = []
    for session in sessions:
        keys = session.chunk_keys_jsonb or {}
        missing = [i for i in range(session.chunk_count) if str(i) not in keys]
        if missing:
            raise AppError(
                status_code=status.HTTP_409_CONFLICT,
                code="UPLOAD_INCOMPLETE",
                message=f"'{session.original_filename}' did not finish uploading. Try again.",
                details={"upload_id": str(session.id), "missing_chunks": missing[:20]},
            )
        try:
            parts = await asyncio.gather(
                *(storage.read(keys[str(i)]) for i in range(session.chunk_count))
            )
        except FileNotFoundError as exc:
            raise AppError(
                status_code=status.HTTP_409_CONFLICT,
                code="UPLOAD_INCOMPLETE",
                message=f"Part of '{session.original_filename}' is missing. Upload it again.",
            ) from exc
        data = b"".join(parts)
        if len(data) != session.size_bytes:
            raise AppError(
                status_code=status.HTTP_409_CONFLICT,
                code="UPLOAD_SIZE_MISMATCH",
                message=f"'{session.original_filename}' arrived incomplete. Upload it again.",
            )
        files.append((session.original_filename, session.declared_content_type, data))

    prepared = _validate_uploads(settings, files)
    submission, _rows = await _create_submission_records(
        db,
        settings=settings,
        caller=caller,
        prepared=prepared,
        title=payload.title,
        selected_subject=payload.selected_subject,
        language_code=payload.language_code,
        manual_transcript=payload.manual_transcript,
        exam_track=payload.exam_track,
    )
    chunk_keys: list[str] = []
    for session in sessions:
        chunk_keys.extend((session.chunk_keys_jsonb or {}).values())
        session.status = "consumed"
        session.submission_id = submission.id
    write_audit_log(
        db,
        actor_id=caller.id,
        actor_role=caller.roles[0] if caller.roles else "student",
        action="homework.submission.created",
        resource_type="homework_submission",
        resource_id=str(submission.id),
        tenant_id=caller.tenant_id,
        metadata={"files": len(files), "page_count": submission.page_count, "flow": "staged"},
    )
    await db.commit()
    await storage.delete(chunk_keys)
    await db.refresh(submission)
    return await _load_submission_detail(db, submission)


async def read_submission_page(
    db: AsyncSession,
    *,
    settings: Settings,
    submission_id: UUID,
    page_no: int,
    caller: AuthenticatedUser,
    force: bool = False,
    ai_gateway: AIRouterGateway | None = None,
) -> HomeworkOcrPageOut:
    """Read one page (OCR + question split). Already-read pages are returned unless forced."""
    submission = _assert_submission_access(
        await db.get(HomeworkSubmission, submission_id), caller, require_owner=True
    )
    row = await db.scalar(
        select(HomeworkOcrResult)
        .where(
            HomeworkOcrResult.submission_id == submission.id,
            HomeworkOcrResult.page_no == page_no,
        )
        .with_for_update()
    )
    if row is None:
        raise AppError(
            status_code=status.HTTP_404_NOT_FOUND,
            code="OCR_PAGE_NOT_FOUND",
            message=f"Page {page_no} was not found in this homework.",
        )
    if not _is_pending(row) and not force:
        return _serialize_ocr_page(row)

    gateway = ai_gateway or AIRouterGateway(settings)
    outcome = await _read_page_outcome(
        settings=settings,
        pipeline=HomeworkOcrPipeline(settings, ai_gateway=gateway),
        row=row,
        language_code=submission.language_code,
        manual_hint=(submission.metadata_jsonb or {}).get("manual_transcript")
        if page_no == 1
        else None,
    )
    reader_meta = outcome.raw_metadata or {}
    if reader_meta.get("busy") and not outcome.extracted_text:
        # Leave the page pending so the client can retry it after a pause.
        await db.rollback()
        raise AppError(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            code="AI_READER_BUSY",
            message="The AI reader is busy right now. This page will be retried.",
            details={"page_no": page_no},
        )
    _apply_outcome(row, outcome)
    await db.commit()
    await db.refresh(row)
    return _serialize_ocr_page(row)


async def evaluate_submission(
    db: AsyncSession,
    *,
    settings: Settings,
    submission_id: UUID,
    caller: AuthenticatedUser,
    subject_override: HomeworkSubjectSelection | None = None,
    ai_gateway: AIRouterGateway | None = None,
) -> HomeworkSubmissionDetailOut:
    """Mark every question once all pages have been read (a new attempt each time)."""
    submission = _assert_submission_access(
        await db.get(HomeworkSubmission, submission_id), caller, require_owner=True
    )
    ocr_rows = await _load_ocr_rows(db, submission.id)
    pending = [r.page_no for r in ocr_rows if _is_pending(r)]
    if pending:
        raise AppError(
            status_code=status.HTTP_409_CONFLICT,
            code="PAGES_NOT_READ",
            message=f"{len(pending)} page(s) have not been read yet.",
            details={"pending_pages": pending},
        )
    if subject_override is not None:
        submission.selected_subject = subject_override
    submission.status = "analyzing"
    await _evaluate_and_persist(
        db,
        settings=settings,
        submission=submission,
        caller=caller,
        gateway=ai_gateway or AIRouterGateway(settings),
        ocr_rows=ocr_rows,
        reuse_previous=subject_override is None,
    )
    await db.commit()
    await db.refresh(submission)
    return await _load_submission_detail(db, submission)


async def list_submissions(
    db: AsyncSession,
    *,
    caller: AuthenticatedUser,
    limit: int = 30,
) -> list[HomeworkSubmissionSummaryOut]:
    """List caller's homework submission history (newest first)."""
    submissions = list(
        (
            await db.scalars(
                select(HomeworkSubmission)
                .where(HomeworkSubmission.student_id == caller.id)
                .order_by(desc(HomeworkSubmission.created_at))
                .limit(max(1, min(limit, 100)))
            )
        ).all()
    )
    if not submissions:
        return []

    sub_ids = [s.id for s in submissions]
    evals = list(
        (
            await db.scalars(
                select(HomeworkEvaluation)
                .where(HomeworkEvaluation.submission_id.in_(sub_ids))
                .order_by(desc(HomeworkEvaluation.attempt_no))
            )
        ).all()
    )
    latest_by_sub: dict[UUID, HomeworkEvaluation] = {}
    for ev in evals:
        if ev.submission_id not in latest_by_sub:
            latest_by_sub[ev.submission_id] = ev

    results: list[HomeworkSubmissionSummaryOut] = []
    for sub in submissions:
        latest = latest_by_sub.get(sub.id)
        results.append(
            HomeworkSubmissionSummaryOut(
                id=sub.id,
                title=sub.title,
                selected_subject=sub.selected_subject,  # type: ignore[arg-type]
                detected_subject=sub.detected_subject,  # type: ignore[arg-type]
                subject_confidence=sub.subject_confidence,
                exam_track=_exam_track(sub),  # type: ignore[arg-type]
                language_code=sub.language_code,
                status=sub.status,  # type: ignore[arg-type]
                page_count=sub.page_count,
                retry_count=sub.retry_count,
                needs_ocr_review=sub.needs_ocr_review,
                latest_overall_status=latest.overall_status if latest else None,  # type: ignore[arg-type]
                latest_confidence=round(float(latest.confidence), 3) if latest else None,
                error_count=len(latest.error_classifications_jsonb or []) if latest else 0,
                created_at=sub.created_at,
                updated_at=sub.updated_at,
            )
        )
    return results


async def get_submission_detail(
    db: AsyncSession,
    *,
    submission_id: UUID,
    caller: AuthenticatedUser,
) -> HomeworkSubmissionDetailOut:
    """Fetch full submission detail including OCR pages, latest evaluation, and attempt history."""
    submission = _assert_submission_access(
        await db.get(HomeworkSubmission, submission_id),
        caller,
    )
    return await _load_submission_detail(db, submission)


async def get_submission_file_payload(
    db: AsyncSession,
    *,
    settings: Settings,
    submission_id: UUID,
    file_id: UUID,
    caller: AuthenticatedUser,
) -> tuple[bytes, str, str]:
    """Return raw sanitized bytes for an authorized caller from private storage."""
    submission = _assert_submission_access(
        await db.get(HomeworkSubmission, submission_id),
        caller,
    )
    file_row = await db.scalar(
        select(HomeworkFile).where(
            HomeworkFile.id == file_id,
            HomeworkFile.submission_id == submission.id,
        )
    )
    if file_row is None:
        raise AppError(
            status_code=status.HTTP_404_NOT_FOUND,
            code="HOMEWORK_FILE_NOT_FOUND",
            message="Homework file page not found.",
        )

    storage = get_private_storage(settings)
    try:
        data = await storage.read(file_row.storage_key)
    except FileNotFoundError as exc:
        raise AppError(
            status_code=status.HTTP_404_NOT_FOUND,
            code="HOMEWORK_FILE_MISSING_IN_STORAGE",
            message="Stored homework file is unavailable.",
        ) from exc

    return data, file_row.mime_type, file_row.original_filename


async def correct_ocr_and_reevaluate(
    db: AsyncSession,
    *,
    settings: Settings,
    submission_id: UUID,
    payload: OcrCorrectionRequest,
    caller: AuthenticatedUser,
    ai_gateway: AIRouterGateway | None = None,
) -> HomeworkSubmissionDetailOut:
    """Save student OCR text corrections, optionally override subject, and re-run evaluation."""
    submission = _assert_submission_access(
        await db.get(HomeworkSubmission, submission_id),
        caller,
        require_owner=True,
    )

    ocr_rows = list(
        (
            await db.scalars(
                select(HomeworkOcrResult)
                .where(HomeworkOcrResult.submission_id == submission.id)
                .order_by(HomeworkOcrResult.page_no.asc())
            )
        ).all()
    )
    by_page = {row.page_no: row for row in ocr_rows}

    for item in payload.pages:
        target = by_page.get(item.page_no)
        if target is None:
            raise AppError(
                status_code=status.HTTP_404_NOT_FOUND,
                code="OCR_PAGE_NOT_FOUND",
                message=f"OCR page {item.page_no} was not found for this submission.",
            )
        target.student_corrected_text = scrub_pii_text(item.corrected_text.strip())
        target.needs_review = False
        target.confidence = max(float(target.confidence), 0.95)

    if payload.subject_override is not None:
        submission.selected_subject = payload.subject_override

    submission.needs_ocr_review = any(r.needs_review for r in ocr_rows)

    if payload.re_evaluate:
        gateway = ai_gateway or AIRouterGateway(settings)
        pipeline = HomeworkOcrPipeline(settings, ai_gateway=gateway)
        corrected_rows = [by_page[p.page_no] for p in payload.pages]
        segmented = await asyncio.gather(
            *(pipeline.segment_text(r.student_corrected_text or "") for r in corrected_rows)
        )
        for row, (items, how, _errors) in zip(corrected_rows, segmented, strict=True):
            raw = dict(row.raw_jsonb or {})
            raw.update(
                {"corrected_items": items, "corrected_segmentation": how, "read_status": "done"}
            )
            row.raw_jsonb = raw
        pending = [r.page_no for r in ocr_rows if _is_pending(r)]
        if pending:
            raise AppError(
                status_code=status.HTTP_409_CONFLICT,
                code="PAGES_NOT_READ",
                message=f"{len(pending)} page(s) have not been read yet.",
                details={"pending_pages": pending},
            )
        await _evaluate_and_persist(
            db,
            settings=settings,
            submission=submission,
            caller=caller,
            gateway=gateway,
            ocr_rows=ocr_rows,
        )
    else:
        for item in payload.pages:
            row = by_page[item.page_no]
            raw = dict(row.raw_jsonb or {})
            raw.pop("corrected_items", None)
            raw["read_status"] = "done"
            row.raw_jsonb = raw

    write_audit_log(
        db,
        actor_id=caller.id,
        actor_role=caller.roles[0] if caller.roles else "student",
        action="homework.ocr.corrected",
        resource_type="homework_submission",
        resource_id=str(submission.id),
        tenant_id=caller.tenant_id,
        metadata={
            "pages_updated": [p.page_no for p in payload.pages],
            "re_evaluated": payload.re_evaluate,
        },
    )

    await db.commit()
    await db.refresh(submission)
    return await _load_submission_detail(db, submission)


async def submit_student_retry(
    db: AsyncSession,
    *,
    settings: Settings,
    submission_id: UUID,
    payload: HomeworkRetryRequest,
    caller: AuthenticatedUser,
    ai_gateway: AIRouterGateway | None = None,
) -> HomeworkSubmissionDetailOut:
    """Evaluate a student's revised attempt against the original detected question & prior errors."""
    submission = _assert_submission_access(
        await db.get(HomeworkSubmission, submission_id),
        caller,
        require_owner=True,
    )

    existing_evals = list(
        (
            await db.scalars(
                select(HomeworkEvaluation)
                .where(HomeworkEvaluation.submission_id == submission.id)
                .order_by(desc(HomeworkEvaluation.attempt_no))
            )
        ).all()
    )
    latest_eval = existing_evals[0] if existing_evals else None
    next_attempt = (latest_eval.attempt_no + 1) if latest_eval else 1

    previous_errors = (
        [
            f"{e.get('category', 'error')}: {e.get('summary', '')}"
            for e in (latest_eval.error_classifications_jsonb or [])
        ]
        if latest_eval
        else []
    )

    revised_clean = scrub_pii_text(payload.revised_work_text.strip())

    if latest_eval is not None and latest_eval.question_results_jsonb:
        return await _retry_multi_question(
            db,
            settings=settings,
            submission=submission,
            caller=caller,
            latest_eval=latest_eval,
            revised_text=revised_clean,
            reflection=payload.student_reflection,
            next_attempt=next_attempt,
            ai_gateway=ai_gateway,
        )

    question_prefix = (
        latest_eval.detected_question.strip()
        if latest_eval and latest_eval.detected_question
        else submission.title
    )
    # Keep question line intact if student only typed their revised steps
    if question_prefix.lower() not in revised_clean.lower():
        combined_retry_text = f"Question: {question_prefix}\nSolution:\n{revised_clean}"
    else:
        combined_retry_text = revised_clean

    effective_subject: HomeworkSubjectSelection = (
        submission.detected_subject  # type: ignore[assignment]
        if submission.detected_subject
        else submission.selected_subject  # type: ignore[assignment]
    )

    draft, validation_report, detected_subject, subject_conf = await evaluate_homework_submission(
        combined_text=combined_retry_text,
        selected_subject=effective_subject,
        ocr_avg_confidence=0.98,
        settings=settings,
        is_minor=caller.is_minor,
        ai_gateway=ai_gateway,
        previous_errors=previous_errors,
        exam_track=_exam_track(submission),
    )

    # Record progress comparison metadata in verifier_results
    prev_error_count = len(previous_errors)
    curr_error_count = len(draft.error_classifications)
    draft.verifier_results["retry_comparison"] = {
        "previous_attempt_no": latest_eval.attempt_no if latest_eval else 0,
        "previous_error_count": prev_error_count,
        "current_error_count": curr_error_count,
        "errors_resolved": max(0, prev_error_count - curr_error_count),
        "improved": (draft.overall_status == "correct" or curr_error_count < prev_error_count),
        "student_reflection_present": bool(
            payload.student_reflection and payload.student_reflection.strip()
        ),
    }

    submission.retry_count += 1
    submission.detected_subject = detected_subject
    submission.subject_confidence = subject_conf
    submission.needs_ocr_review = False
    submission.status = "completed" if draft.overall_status == "correct" else "retry_pending"

    _persist_evaluation_row(
        db,
        submission_id=submission.id,
        attempt_no=next_attempt,
        draft=draft,
        validation_report=validation_report,
    )

    db.add(
        OutboxEvent(
            tenant_id=caller.tenant_id,
            aggregate_type="homework_submission",
            aggregate_id=str(submission.id),
            topic="HOMEWORK_RETRY_EVALUATED",
            idempotency_key=f"hw_retry:{submission.id}:attempt:{next_attempt}",
            payload_jsonb={
                "submission_id": str(submission.id),
                "student_id": str(caller.id),
                "attempt_no": next_attempt,
                "overall_status": draft.overall_status,
                "errors_resolved": max(0, prev_error_count - curr_error_count),
            },
            available_at=datetime.now(UTC),
        )
    )

    write_audit_log(
        db,
        actor_id=caller.id,
        actor_role=caller.roles[0] if caller.roles else "student",
        action="homework.retry.submitted",
        resource_type="homework_submission",
        resource_id=str(submission.id),
        tenant_id=caller.tenant_id,
        metadata={
            "attempt_no": next_attempt,
            "previous_error_count": prev_error_count,
            "current_error_count": curr_error_count,
            "overall_status": draft.overall_status,
        },
    )

    await db.commit()
    await db.refresh(submission)
    return await _load_submission_detail(db, submission)


async def _retry_multi_question(
    db: AsyncSession,
    *,
    settings: Settings,
    submission: HomeworkSubmission,
    caller: AuthenticatedUser,
    latest_eval: HomeworkEvaluation,
    revised_text: str,
    reflection: str | None,
    next_attempt: int,
    ai_gateway: AIRouterGateway | None,
) -> HomeworkSubmissionDetailOut:
    """Re-mark revised answers for a multi-question submission.

    The student may resend only the questions they redid ("3. ..."). Questions they did not
    resend keep their previous result; the original question text is reused by label.
    """
    gateway = ai_gateway or AIRouterGateway(settings)
    pipeline = HomeworkOcrPipeline(settings, ai_gateway=gateway)
    new_items, _how, _errors = await pipeline.segment_text(revised_text)
    previous = latest_eval.question_results_jsonb or []
    by_label = {_label_norm(q.get("label", "")): q for q in previous}
    labels_match = any(_label_norm(i.get("label", "")) in by_label for i in new_items)
    if len(previous) == 1 and new_items and not labels_match:
        # One-question homework: the whole revised text is the new answer to that question.
        only = previous[0]
        new_items = [
            {
                "label": only.get("label", "1"),
                "question": only.get("question", ""),
                "student_answer": revised_text,
                "continues_previous": False,
            }
        ]
    for it in new_items:
        prev = by_label.get(_label_norm(it.get("label", "")))
        if prev and not it.get("question"):
            it["question"] = prev.get("question", "")
        it["continues_previous"] = False
    items, dropped = merge_page_items(
        [(1, new_items)], max_questions=settings.homework_max_questions
    )
    previous_errors = [
        f"Q{q.get('label')}: {m.get('category')}: {m.get('summary')}"
        for q in previous
        for m in (q.get("mistakes") or [])
    ][:30]
    multi = await evaluate_questions(
        items,
        combined_text=revised_text,
        selected_subject=(submission.detected_subject or submission.selected_subject),  # type: ignore[arg-type]
        ocr_avg_confidence=0.98,
        settings=settings,
        is_minor=caller.is_minor,
        ai_gateway=gateway,
        previous_errors=previous_errors,
        dropped_questions=dropped,
        exam_track=_exam_track(submission),
    )
    redone = {_label_norm(r["label"]) for r in multi.results}
    kept = [q for q in previous if _label_norm(q.get("label", "")) not in redone]
    combined = sorted(
        multi.results + kept,
        key=lambda q: (_label_sort(q.get("label", "")), q.get("number", 0)),
    )

    if multi.results:
        draft, report, _subj, _conf = aggregate_results(
            combined,
            main_subject=multi.subject,
            subject_conf=multi.subject_confidence,
            provider=None if multi.draft.is_fallback else multi.draft.provider_used,
            model_id=None if multi.draft.is_fallback else multi.draft.model_id,
            provider_errors=[],
            issues=list(multi.report.issues),
            ocr_avg_confidence=0.98,
            settings=settings,
            dropped_questions=dropped,
        )
        multi.draft, multi.report = draft, report
    prev_wrong = sum(1 for q in previous if q.get("status") in ("incorrect", "partially_correct"))
    now_wrong = sum(1 for q in combined if q.get("status") in ("incorrect", "partially_correct"))
    multi.draft.verifier_results["retry_comparison"] = {
        "previous_attempt_no": latest_eval.attempt_no,
        "previous_error_count": prev_wrong,
        "current_error_count": now_wrong,
        "errors_resolved": max(0, prev_wrong - now_wrong),
        "improved": now_wrong < prev_wrong,
        "student_reflection_present": bool(reflection and reflection.strip()),
        "questions_redone": len(multi.results),
    }
    submission.retry_count += 1
    submission.needs_ocr_review = False
    submission.status = "completed" if now_wrong == 0 else "retry_pending"
    eval_row = _persist_evaluation_row(
        db,
        submission_id=submission.id,
        attempt_no=next_attempt,
        draft=multi.draft,
        validation_report=multi.report,
    )
    eval_row.question_results_jsonb = combined
    write_audit_log(
        db,
        actor_id=caller.id,
        actor_role=caller.roles[0] if caller.roles else "student",
        action="homework.retry.submitted",
        resource_type="homework_submission",
        resource_id=str(submission.id),
        tenant_id=caller.tenant_id,
        metadata={"attempt_no": next_attempt, "questions_redone": len(multi.results)},
    )
    await db.commit()
    await db.refresh(submission)
    return await _load_submission_detail(db, submission)


def _label_norm(label: str) -> str:
    return _label_key(str(label))


def _label_sort(label: str) -> tuple[int, str]:
    m = re.search(r"\d+", str(label))
    return (int(m.group()) if m else 10_000, str(label))


async def unlock_next_hint(
    db: AsyncSession,
    *,
    submission_id: UUID,
    target_level: int | None,
    caller: AuthenticatedUser,
) -> HomeworkEvaluationOut:
    """Gradually unlock the next hint level (1 -> 2 -> 3) without spoiling the final solution."""
    submission = _assert_submission_access(
        await db.get(HomeworkSubmission, submission_id),
        caller,
        require_owner=True,
    )
    latest_eval = await db.scalar(
        select(HomeworkEvaluation)
        .where(HomeworkEvaluation.submission_id == submission.id)
        .order_by(desc(HomeworkEvaluation.attempt_no))
        .limit(1)
    )
    if latest_eval is None:
        raise AppError(
            status_code=status.HTTP_404_NOT_FOUND,
            code="HOMEWORK_EVALUATION_NOT_FOUND",
            message="No evaluation exists for this submission yet.",
        )

    desired = (
        target_level
        if target_level is not None
        else min(MAX_HINT_LEVEL, int(latest_eval.current_hint_level_unlocked) + 1)
    )
    # Enforce step-by-step progression: cannot jump more than 1 level ahead of current
    allowed_next = min(MAX_HINT_LEVEL, int(latest_eval.current_hint_level_unlocked) + 1)
    new_level = max(int(latest_eval.current_hint_level_unlocked), min(desired, allowed_next))

    if new_level != latest_eval.current_hint_level_unlocked:
        latest_eval.current_hint_level_unlocked = new_level
        write_audit_log(
            db,
            actor_id=caller.id,
            actor_role=caller.roles[0] if caller.roles else "student",
            action="homework.hint.unlocked",
            resource_type="homework_evaluation",
            resource_id=str(latest_eval.id),
            tenant_id=caller.tenant_id,
            metadata={"submission_id": str(submission.id), "hint_level": new_level},
        )
        await db.commit()
        await db.refresh(latest_eval)

    return _serialize_evaluation(latest_eval)


async def reveal_complete_solution(
    db: AsyncSession,
    *,
    submission_id: UUID,
    confirm_reveal: bool,
    caller: AuthenticatedUser,
) -> HomeworkEvaluationOut:
    """Explicitly unlock the complete solution only when the student confirms reveal."""
    if not confirm_reveal:
        raise AppError(
            status_code=status.HTTP_400_BAD_REQUEST,
            code="SOLUTION_REVEAL_CONFIRMATION_REQUIRED",
            message="Set confirm_reveal=true to reveal the complete solution after trying hints.",
        )

    submission = _assert_submission_access(
        await db.get(HomeworkSubmission, submission_id),
        caller,
        require_owner=True,
    )
    latest_eval = await db.scalar(
        select(HomeworkEvaluation)
        .where(HomeworkEvaluation.submission_id == submission.id)
        .order_by(desc(HomeworkEvaluation.attempt_no))
        .limit(1)
    )
    if latest_eval is None:
        raise AppError(
            status_code=status.HTTP_404_NOT_FOUND,
            code="HOMEWORK_EVALUATION_NOT_FOUND",
            message="No evaluation exists for this submission yet.",
        )

    if not latest_eval.solution_revealed:
        latest_eval.solution_revealed = True
        latest_eval.current_hint_level_unlocked = MAX_HINT_LEVEL
        write_audit_log(
            db,
            actor_id=caller.id,
            actor_role=caller.roles[0] if caller.roles else "student",
            action="homework.solution.revealed",
            resource_type="homework_evaluation",
            resource_id=str(latest_eval.id),
            tenant_id=caller.tenant_id,
            metadata={"submission_id": str(submission.id), "attempt_no": latest_eval.attempt_no},
        )
        await db.commit()
        await db.refresh(latest_eval)

    return _serialize_evaluation(latest_eval)


async def count_evaluations(db: AsyncSession, submission_id: UUID) -> int:
    """How many marking runs a submission has had (used to price re-checks, ADR-030)."""
    total = await db.scalar(
        select(func.count())
        .select_from(HomeworkEvaluation)
        .where(HomeworkEvaluation.submission_id == submission_id)
    )
    return int(total or 0)
