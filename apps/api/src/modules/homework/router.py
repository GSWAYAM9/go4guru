"""FastAPI REST endpoints for Phase 6 Homework AI (F-029)."""

from __future__ import annotations

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, Query, Request, Response, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.auth_context import (
    AuthenticatedUser,
    get_db_session,
    require_any_permission,
    require_permissions,
)
from src.core.config import Settings, get_settings
from src.core.errors import AppError
from src.modules.billing.public import charge_student_credits, require_student_credits
from src.modules.homework import service
from src.modules.homework.schemas import (
    EvaluateRequest,
    HomeworkEvaluationOut,
    HomeworkExamTrack,
    HomeworkOcrPageOut,
    HomeworkRetryRequest,
    HomeworkSubjectSelection,
    HomeworkSubmissionDetailOut,
    HomeworkSubmissionSummaryOut,
    OcrCorrectionRequest,
    RevealSolutionRequest,
    StagedSubmissionRequest,
    UnlockHintRequest,
    UploadSessionCreateRequest,
    UploadSessionOut,
)

homework_router = APIRouter(prefix="/api/v1/homework", tags=["homework"])


def _homework_ref(submission_id: UUID) -> str:
    return f"homework:{submission_id}"


async def _marking_ref(db: AsyncSession, submission_id: UUID, kind: str) -> str:
    """First marking shares the reading charge; later runs are numbered so each pays once."""
    previous = await service.count_evaluations(db, submission_id)
    if previous == 0:
        return _homework_ref(submission_id)
    return f"homework:{submission_id}:{kind}:{previous}"


def _resolve_settings(request: Request) -> Settings:
    return getattr(request.app.state, "settings", get_settings())


@homework_router.post(
    "/submissions",
    response_model=HomeworkSubmissionDetailOut,
    status_code=status.HTTP_201_CREATED,
)
async def upload_homework_submission(
    request: Request,
    files: Annotated[
        list[UploadFile],
        File(description="Homework photos (JPEG/PNG/WebP), PDF, Word (.docx) or .txt files"),
    ],
    title: Annotated[str, Form(min_length=1, max_length=200)] = "Homework Submission",
    selected_subject: Annotated[HomeworkSubjectSelection, Form()] = "auto",
    exam_track: Annotated[HomeworkExamTrack | None, Form()] = None,
    language_code: Annotated[str, Form(min_length=2, max_length=16)] = "en",
    manual_transcript: Annotated[str | None, Form(max_length=20000)] = None,
    subject_id: Annotated[UUID | None, Form()] = None,
    chapter_id: Annotated[UUID | None, Form()] = None,
    concept_id: Annotated[UUID | None, Form()] = None,
    caller: AuthenticatedUser = Depends(require_permissions("homework:manage_own")),  # noqa: B008
    db: AsyncSession = Depends(get_db_session),  # noqa: B008
) -> HomeworkSubmissionDetailOut:
    """Upload one or more homework pages, run OCR + subject-aware evaluation, and return Hint Level 1."""
    settings = _resolve_settings(request)
    # Read bounded bytes per uploaded file (+1 byte sentinel so service reports FILE_TOO_LARGE cleanly)
    max_read = settings.homework_max_file_bytes + 1
    uploaded_payloads: list[tuple[str | None, str | None, bytes]] = []
    for upload in files:
        raw = await upload.read(max_read)
        uploaded_payloads.append((upload.filename, upload.content_type, raw))
        await upload.close()

    await require_student_credits(db, caller, request, action="photo_doubt")
    result = await service.create_submission_and_evaluate(
        db,
        settings=settings,
        caller=caller,
        uploaded_files=uploaded_payloads,
        title=title,
        selected_subject=selected_subject,
        language_code=language_code,
        manual_transcript=manual_transcript,
        subject_id=subject_id,
        chapter_id=chapter_id,
        concept_id=concept_id,
        exam_track=exam_track,
    )
    await charge_student_credits(
        db, caller, request, action="photo_doubt", ref=_homework_ref(result.id), count_repeat=False
    )
    return result


# --- Staged flow for large / many-page homework ------------------------------------------
# Each request stays small and short: files go up in chunks, then every page is read in its
# own request, then all questions are marked. The browser drives the steps and shows progress.


@homework_router.post(
    "/uploads",
    response_model=UploadSessionOut,
    status_code=status.HTTP_201_CREATED,
)
async def start_homework_upload(
    request: Request,
    payload: UploadSessionCreateRequest,
    caller: AuthenticatedUser = Depends(require_permissions("homework:manage_own")),  # noqa: B008
    db: AsyncSession = Depends(get_db_session),  # noqa: B008
) -> UploadSessionOut:
    """Start a chunked upload for one file; returns the chunk size and count to send."""
    return await service.create_upload_session(
        db, settings=_resolve_settings(request), caller=caller, payload=payload
    )


@homework_router.put(
    "/uploads/{upload_id}/chunks/{index}",
    response_model=UploadSessionOut,
)
async def put_homework_upload_chunk(
    request: Request,
    upload_id: UUID,
    index: int,
    caller: AuthenticatedUser = Depends(require_permissions("homework:manage_own")),  # noqa: B008
    db: AsyncSession = Depends(get_db_session),  # noqa: B008
) -> UploadSessionOut:
    """Send one chunk as the raw request body (application/octet-stream)."""
    settings = _resolve_settings(request)
    limit = settings.homework_upload_chunk_bytes
    declared = request.headers.get("content-length")
    if declared and declared.isdigit() and int(declared) > limit:
        raise AppError(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            code="CHUNK_TOO_LARGE",
            message=f"Each chunk must be at most {limit} bytes.",
        )
    data = bytearray()
    async for part in request.stream():
        data.extend(part)
        if len(data) > limit:
            raise AppError(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                code="CHUNK_TOO_LARGE",
                message=f"Each chunk must be at most {limit} bytes.",
            )
    return await service.put_upload_chunk(
        db, settings=settings, caller=caller, upload_id=upload_id, index=index, data=bytes(data)
    )


@homework_router.post(
    "/submissions/staged",
    response_model=HomeworkSubmissionDetailOut,
    status_code=status.HTTP_201_CREATED,
)
async def create_homework_from_uploads(
    request: Request,
    payload: StagedSubmissionRequest,
    caller: AuthenticatedUser = Depends(require_permissions("homework:manage_own")),  # noqa: B008
    db: AsyncSession = Depends(get_db_session),  # noqa: B008
) -> HomeworkSubmissionDetailOut:
    """Assemble the uploaded files and create the submission; its pages start as pending."""
    return await service.create_submission_from_uploads(
        db, settings=_resolve_settings(request), caller=caller, payload=payload
    )


@homework_router.post(
    "/submissions/{submission_id}/pages/{page_no}/read",
    response_model=HomeworkOcrPageOut,
)
async def read_homework_page(
    request: Request,
    submission_id: UUID,
    page_no: int,
    force: Annotated[bool, Query()] = False,
    caller: AuthenticatedUser = Depends(require_permissions("homework:manage_own")),  # noqa: B008
    db: AsyncSession = Depends(get_db_session),  # noqa: B008
) -> HomeworkOcrPageOut:
    """Read one page (OCR + split into questions). 503 AI_READER_BUSY means retry shortly."""
    # Reading the pages and the first marking together are one photo doubt (ADR-030): the
    # first page read pays for it, later pages and the first marking are free.
    ref = _homework_ref(submission_id)
    await require_student_credits(
        db, caller, request, action="photo_doubt", ref=ref, count_repeat=False
    )
    page = await service.read_submission_page(
        db,
        settings=_resolve_settings(request),
        submission_id=submission_id,
        page_no=page_no,
        caller=caller,
        force=force,
    )
    await charge_student_credits(
        db, caller, request, action="photo_doubt", ref=ref, count_repeat=False
    )
    return page


@homework_router.post(
    "/submissions/{submission_id}/evaluate",
    response_model=HomeworkSubmissionDetailOut,
)
async def evaluate_homework_submission(
    request: Request,
    submission_id: UUID,
    payload: EvaluateRequest | None = None,
    caller: AuthenticatedUser = Depends(require_permissions("homework:manage_own")),  # noqa: B008
    db: AsyncSession = Depends(get_db_session),  # noqa: B008
) -> HomeworkSubmissionDetailOut:
    """Mark every question once all pages are read. Each call is a new attempt (Re-check)."""
    # The first marking is covered by the page reading; every Re-check is a new photo doubt.
    ref = await _marking_ref(db, submission_id, "recheck")
    await require_student_credits(
        db, caller, request, action="photo_doubt", ref=ref, count_repeat=False
    )
    result = await service.evaluate_submission(
        db,
        settings=_resolve_settings(request),
        submission_id=submission_id,
        caller=caller,
        subject_override=payload.subject_override if payload else None,
    )
    await charge_student_credits(
        db, caller, request, action="photo_doubt", ref=ref, count_repeat=False
    )
    return result


@homework_router.get(
    "/submissions",
    response_model=list[HomeworkSubmissionSummaryOut],
)
async def list_homework_submissions(
    limit: Annotated[int, Query(ge=1, le=100)] = 30,
    caller: AuthenticatedUser = Depends(require_permissions("homework:manage_own")),  # noqa: B008
    db: AsyncSession = Depends(get_db_session),  # noqa: B008
) -> list[HomeworkSubmissionSummaryOut]:
    """Return authenticated student's homework submission history."""
    return await service.list_submissions(db, caller=caller, limit=limit)


@homework_router.get(
    "/submissions/{submission_id}",
    response_model=HomeworkSubmissionDetailOut,
)
async def get_homework_submission(
    submission_id: UUID,
    caller: AuthenticatedUser = Depends(  # noqa: B008
        require_any_permission("homework:manage_own", "homework:review")
    ),
    db: AsyncSession = Depends(get_db_session),  # noqa: B008
) -> HomeworkSubmissionDetailOut:
    """Return full homework submission detail, OCR pages, evaluation, and attempt history."""
    return await service.get_submission_detail(db, submission_id=submission_id, caller=caller)


@homework_router.get("/submissions/{submission_id}/files/{file_id}")
async def download_homework_file(
    request: Request,
    submission_id: UUID,
    file_id: UUID,
    caller: AuthenticatedUser = Depends(  # noqa: B008
        require_any_permission("homework:manage_own", "homework:review")
    ),
    db: AsyncSession = Depends(get_db_session),  # noqa: B008
) -> Response:
    """Serve sanitized homework page bytes from private storage to authorized callers only."""
    settings = _resolve_settings(request)
    data, mime_type, filename = await service.get_submission_file_payload(
        db,
        settings=settings,
        submission_id=submission_id,
        file_id=file_id,
        caller=caller,
    )
    safe_disposition = filename.replace('"', "_")
    return Response(
        content=data,
        media_type=mime_type,
        headers={
            "Content-Disposition": f'attachment; filename="{safe_disposition}"',
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "private, no-store",
        },
    )


@homework_router.patch(
    "/submissions/{submission_id}/ocr",
    response_model=HomeworkSubmissionDetailOut,
)
async def correct_homework_ocr(
    request: Request,
    submission_id: UUID,
    payload: OcrCorrectionRequest,
    caller: AuthenticatedUser = Depends(require_permissions("homework:manage_own")),  # noqa: B008
    db: AsyncSession = Depends(get_db_session),  # noqa: B008
) -> HomeworkSubmissionDetailOut:
    """Correct low-confidence or misread OCR text and optionally re-run evaluation."""
    settings = _resolve_settings(request)
    ref: str | None = None
    if payload.re_evaluate:
        # Marking again with corrected text is a new photo doubt (ADR-030).
        ref = await _marking_ref(db, submission_id, "corrected")
        await require_student_credits(
            db, caller, request, action="photo_doubt", ref=ref, count_repeat=False
        )
    result = await service.correct_ocr_and_reevaluate(
        db,
        settings=settings,
        submission_id=submission_id,
        payload=payload,
        caller=caller,
    )
    if ref is not None:
        await charge_student_credits(
            db, caller, request, action="photo_doubt", ref=ref, count_repeat=False
        )
    return result


@homework_router.post(
    "/submissions/{submission_id}/retry",
    response_model=HomeworkSubmissionDetailOut,
)
async def submit_homework_retry(
    request: Request,
    submission_id: UUID,
    payload: HomeworkRetryRequest,
    caller: AuthenticatedUser = Depends(require_permissions("homework:manage_own")),  # noqa: B008
    db: AsyncSession = Depends(get_db_session),  # noqa: B008
) -> HomeworkSubmissionDetailOut:
    """Submit revised student working steps and compare progress against prior attempt."""
    settings = _resolve_settings(request)
    # Checking revised working is a new AI marking run: one photo doubt (ADR-030).
    ref = await _marking_ref(db, submission_id, "retry")
    await require_student_credits(
        db, caller, request, action="photo_doubt", ref=ref, count_repeat=False
    )
    result = await service.submit_student_retry(
        db,
        settings=settings,
        submission_id=submission_id,
        payload=payload,
        caller=caller,
    )
    await charge_student_credits(
        db, caller, request, action="photo_doubt", ref=ref, count_repeat=False
    )
    return result


@homework_router.post(
    "/submissions/{submission_id}/hints/unlock",
    response_model=HomeworkEvaluationOut,
)
async def unlock_homework_hint(
    submission_id: UUID,
    payload: UnlockHintRequest,
    caller: AuthenticatedUser = Depends(require_permissions("homework:manage_own")),  # noqa: B008
    db: AsyncSession = Depends(get_db_session),  # noqa: B008
) -> HomeworkEvaluationOut:
    """Unlock the next graduated hint level (Level 1 -> Level 2 -> Level 3)."""
    return await service.unlock_next_hint(
        db,
        submission_id=submission_id,
        target_level=payload.target_level,
        caller=caller,
    )


@homework_router.post(
    "/submissions/{submission_id}/solution/reveal",
    response_model=HomeworkEvaluationOut,
)
async def reveal_homework_solution(
    submission_id: UUID,
    payload: RevealSolutionRequest,
    caller: AuthenticatedUser = Depends(require_permissions("homework:manage_own")),  # noqa: B008
    db: AsyncSession = Depends(get_db_session),  # noqa: B008
) -> HomeworkEvaluationOut:
    """Explicitly reveal the complete solution once the student confirms."""
    return await service.reveal_complete_solution(
        db,
        submission_id=submission_id,
        confirm_reveal=payload.confirm_reveal,
        caller=caller,
    )
