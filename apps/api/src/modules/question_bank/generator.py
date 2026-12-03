"""AI question generation with deterministic + independent verification (ADR-014).

Pipeline per chapter (AGENTS.md §9: no monolithic prompt, max 2 verifier rounds):
  1. Writer call: ~12 MCQs + 3-6 chapter topics as JSON (no student data is sent).
  2. Structural checks: 4 distinct non-empty options, exactly one key, no "all/none of the above".
  3. Numerical questions: SymPy recomputes `answer_expression`; the keyed option must match it
     (1% relative tolerance) and no other option may match.
  4. Examiner call: a separate, temperature-0 call re-solves every surviving question WITHOUT the
     key. Only questions where the examiner independently picks the keyed option are kept.
     If the examiner cannot run, nothing is published (no unverified answer keys).
  5. Canonical-hash dedup against the bank, then publish as ai_generated=true, provenance
     source_type='ai_generated' (never PYQ), with ai_metadata_jsonb.needs_human_review=true so
     academic reviewers can still archive via the normal review flow.
"""

from __future__ import annotations

import json
import re
from dataclasses import dataclass, field
from datetime import UTC, datetime
from decimal import Decimal
from typing import Any, Literal
from uuid import UUID

import sympy
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.config import Settings
from src.modules.ai.public import (
    AIRouterGateway,
    ProviderInvocationRequest,
    verify_math_expression,
)
from src.modules.content.public import ensure_ai_generated_source
from src.modules.curriculum.public import (
    ChapterGenerationContext,
    ensure_chapter_topics,
    get_chapter_generation_context,
)
from src.modules.question_bank.importer import compute_canonical_hash
from src.modules.question_bank.models import (
    Question,
    QuestionHint,
    QuestionOption,
    QuestionProvenance,
    QuestionSolution,
    QuestionVersion,
)

OPTION_KEYS = ("A", "B", "C", "D")
_BANNED_OPTION = re.compile(r"\b(all|none|both) of the (above|these)\b", re.IGNORECASE)
_NUMBER = re.compile(r"[-+]?\d+(?:\.\d+)?(?:\s*[x\u00d7]\s*10\^?\s*\{?([-+]?\d+)\}?|[eE][-+]?\d+)?")

WRITER_SYSTEM = (
    "You are a senior Indian school-exam paper setter (CBSE, JEE Main/Advanced, NEET). Write "
    "ORIGINAL multiple-choice questions; never copy textbook or past-paper text. Every question "
    "must have exactly one correct option. Use $...$ LaTeX for maths. Output JSON only."
)
EXAMINER_SYSTEM = (
    "You are an independent senior examiner for JEE/NEET/CBSE. Solve each multiple-choice "
    "question yourself from first principles; do not trust the wording of any option. Check "
    "the physical setup carefully (directions of vectors, what is parallel or perpendicular, "
    "units, signs). Write brief working, then pick the single correct option. If the question "
    "is ambiguous, physically ill-posed, or has zero or several correct options, mark it "
    "invalid. Output JSON only."
)


@dataclass
class GeneratedQuestion:
    topic: str
    stem: str
    options: list[str]
    correct_index: int
    difficulty: str
    explanation: str
    steps: list[str]
    hint: str
    common_mistake: str
    answer_expression: str | None
    checks: list[str] = field(default_factory=list)


@dataclass
class GenerationReport:
    chapter_id: UUID
    chapter_title: str
    requested: int
    written: int = 0
    published: int = 0
    rejected: list[str] = field(default_factory=list)
    topics: list[str] = field(default_factory=list)
    writer_model: str | None = None
    examiner_model: str | None = None
    error: str | None = None


def _writer_prompt(ctx: ChapterGenerationContext, n: int, avoid: list[str]) -> str:
    if ctx.grade_number >= 11:
        level = (
            "JEE Main/Advanced and NEET level where the chapter is in those syllabi; "
            "also CBSE board"
        )
    elif ctx.grade_number >= 9:
        level = "CBSE Class 9-10 school and board level, with some olympiad/NTSE-style reasoning"
    else:
        level = (
            "CBSE middle-school level in simple, age-appropriate language, with some "
            "olympiad-style reasoning"
        )
    avoid_block = "\n".join(f"- {a[:140]}" for a in avoid[:25]) or "- (none yet)"
    return f"""Subject: {ctx.subject_name}
Class: {ctx.grade_number}
Chapter: {ctx.chapter_title}
Standard: {level}

Write {n} different multiple-choice questions covering this chapter: about 30% easy, 45% medium,
25% hard. Mix conceptual and numerical questions where the subject allows. Do not repeat or
paraphrase these existing questions:
{avoid_block}

Rules:
- Test the concepts this chapter teaches at this class level. Do not refer to textbook pages,
  figures, activities or "the passage"; every question must stand on its own.
- Exactly 4 options, all different, all plausible; exactly one correct. Never use "all of the
  above", "none of the above" or "both of these".
- For a numerical question, give "answer_expression": a plain arithmetic expression (numbers,
  + - * / ^, sqrt, pi, sin/cos/tan in radians, log, exp) whose value equals the correct option's
  number in the option's unit. Write numbers in options plainly (e.g. "2.5 m/s", "3.2 x 10^-19 J").
  For non-numerical questions set "answer_expression" to null.
- "explanation": why the key is right and why the strongest distractor is wrong (2-4 sentences).
- "steps": 2-5 short solution steps. "hint": a nudge that does not reveal the answer.
- "common_mistake": the misconception the main distractor targets.
- Also list 3-6 short topic titles for this chapter, and tag each question with one of them.

Return JSON exactly like:
{{"topics": ["..."], "questions": [{{"topic": "...", "stem": "...", "options": ["...", "...",
"...", "..."], "correct_index": 0, "difficulty": "easy|medium|hard", "explanation": "...",
"steps": ["..."], "hint": "...", "common_mistake": "...", "answer_expression": null}}]}}"""


def _examiner_prompt(questions: list[GeneratedQuestion]) -> str:
    items = [
        {
            "index": i,
            "question": q.stem,
            "options": {k: o for k, o in zip(OPTION_KEYS, q.options, strict=True)},
        }
        for i, q in enumerate(questions)
    ]
    return (
        "Solve every question below independently. If a question is ambiguous, has no correct "
        "option, or has more than one correct option, mark it invalid.\n\n"
        f"{json.dumps(items, ensure_ascii=False)}\n\n"
        'Return JSON: {"answers": [{"index": 0, "working": "<= 60 words", '
        '"choice": "A|B|C|D", "valid": true}]}'
    )


# One escape sequence at a time, so an already-doubled backslash ("\\\\left") is never split.
# \nu, \neq, \nabla... written with one backslash would decode to newline + letters;
# \uparrow, \underline are invalid \u escapes; \left, \vec, \sqrt are invalid escapes.
_ESCAPE = re.compile(
    r"\\(\\|u[0-9a-fA-F]{4}|.)",
    re.DOTALL,
)
_NEWLINE_LATEX_TAIL = re.compile(r"(?:u|eq|e|abla|eg|ot|otin|ewline)(?![A-Za-z])")


def _repair_escape(m: re.Match[str]) -> str:
    seq = m.group(1)
    if seq == "\\" or (seq.startswith("u") and len(seq) == 5):
        return m.group(0)
    if seq == "n" and _NEWLINE_LATEX_TAIL.match(m.string, m.end()):
        return "\\\\n"  # LaTeX command such as \nu
    if seq in '"/bfnrt':
        return m.group(0)
    return "\\\\" + seq


_LATEX_CONTROL = {"\f": "\\f", "\b": "\\b", "\t": "\\t", "\r": "\\r", "\v": "\\v"}


def _restore_latex(value: Any) -> Any:
    """\\frac, \\theta, \\beta written with ONE backslash decode to control characters."""
    if isinstance(value, str):
        for ch, latex in _LATEX_CONTROL.items():
            value = value.replace(ch, latex)
        return value
    if isinstance(value, list):
        return [_restore_latex(v) for v in value]
    if isinstance(value, dict):
        return {k: _restore_latex(v) for k, v in value.items()}
    return value


def parse_model_json(raw: str) -> Any:
    """Parse a model's JSON reply, repairing single-backslash LaTeX (\\omega, \\frac)."""
    text = raw.strip()
    if text.startswith("```"):
        text = text.split("\n", 1)[1] if "\n" in text else ""
        text = text.rsplit("```", 1)[0]
    start = min((i for i in (text.find("{"), text.find("[")) if i >= 0), default=-1)
    if start < 0:
        return None
    text = text[start:]
    repaired = _ESCAPE.sub(_repair_escape, text)
    decoder = json.JSONDecoder()
    for candidate in (repaired, text):
        try:
            # raw_decode tolerates prose or a second object after the JSON.
            return _restore_latex(decoder.raw_decode(candidate)[0])
        except ValueError:
            continue
    return _salvage_questions(repaired)


def _salvage_questions(text: str) -> dict[str, Any] | None:
    """Keep the complete question objects of a reply that was cut off mid-array."""
    decoder = json.JSONDecoder()
    key = text.find('"questions"')
    if key < 0:
        return None
    pos = text.find("[", key)
    if pos < 0:
        return None
    questions: list[Any] = []
    pos += 1
    while True:
        nxt = text.find("{", pos)
        if nxt < 0:
            break
        try:
            obj, end = decoder.raw_decode(text, nxt)
        except ValueError:
            break
        questions.append(obj)
        pos = end
    if not questions:
        return None
    topics: list[Any] = []
    t = text.find('"topics"')
    if 0 <= t < key:
        try:
            topics = decoder.raw_decode(text, text.find("[", t))[0]
        except ValueError:
            topics = []
    salvaged: dict[str, Any] = _restore_latex({"topics": topics, "questions": questions})
    return salvaged


_LATEX_CMD = re.compile(r"\\[a-zA-Z]+")


def _delimit_math(text: str) -> str:
    """Wrap a delimiter-free formula option ("\\frac{1}{2} B \\omega L^2") in $...$."""
    t = text.strip()
    if not t or "$" in t or "\\(" in t or "\\[" in t or not _LATEX_CMD.search(t):
        return text
    prose = re.findall(r"[A-Za-z]{4,}", _LATEX_CMD.sub(" ", t))
    return f"${t}$" if not prose and len(t) <= 120 else text


def _parse_examiner_answers(verdicts: dict[str, Any] | None) -> dict[int, dict[str, Any]]:
    out: dict[int, dict[str, Any]] = {}
    raw = (verdicts or {}).get("answers") or (verdicts or {}).get("results") or []
    for pos, a in enumerate(raw if isinstance(raw, list) else []):
        if not isinstance(a, dict):
            continue
        try:
            out[int(a.get("index", pos))] = a
        except (TypeError, ValueError):
            continue
    return out


def _choice_letter(value: Any) -> str:
    """'B', 'b', 'Option B', 'B)', 1 (0-based index) -> 'B'; anything else -> ''."""
    if isinstance(value, int) and not isinstance(value, bool) and 0 <= value <= 3:
        return OPTION_KEYS[value]
    m = re.search(r"\b([ABCD])\b", str(value or "").upper().replace("OPTION", " "))
    return m.group(1) if m else ""


def _parse_questions(payload: dict[str, Any] | None) -> tuple[list[str], list[GeneratedQuestion]]:
    if not isinstance(payload, dict):
        return [], []
    topics = [str(t).strip() for t in payload.get("topics") or [] if str(t).strip()][:6]
    out: list[GeneratedQuestion] = []
    for raw in payload.get("questions") or []:
        if not isinstance(raw, dict):
            continue
        try:
            options = [_delimit_math(str(o).strip()) for o in raw.get("options") or []]
            out.append(
                GeneratedQuestion(
                    topic=str(raw.get("topic") or "").strip(),
                    stem=str(raw.get("stem") or "").strip(),
                    options=options,
                    correct_index=int(raw.get("correct_index", -1)),
                    difficulty=str(raw.get("difficulty") or "medium").strip().lower(),
                    explanation=str(raw.get("explanation") or "").strip(),
                    steps=[str(s).strip() for s in raw.get("steps") or [] if str(s).strip()][:6],
                    hint=str(raw.get("hint") or "").strip(),
                    common_mistake=str(raw.get("common_mistake") or "").strip(),
                    answer_expression=(str(raw["answer_expression"]).strip() or None)
                    if raw.get("answer_expression") not in (None, "", "null")
                    else None,
                )
            )
        except (TypeError, ValueError):
            continue
    return topics, out


def structural_problem(q: GeneratedQuestion) -> str | None:
    if len(q.stem) < 15:
        return "stem too short"
    if len(q.options) != 4 or any(not o for o in q.options):
        return "needs exactly 4 non-empty options"
    if len({o.lower() for o in q.options}) != 4:
        return "duplicate options"
    if not 0 <= q.correct_index <= 3:
        return "invalid correct_index"
    if any(_BANNED_OPTION.search(o) for o in q.options):
        return "uses all/none of the above"
    if len(q.explanation) < 20:
        return "explanation missing"
    if q.difficulty not in {"easy", "medium", "hard"}:
        q.difficulty = "medium"
    return None


def option_number(text: str) -> float | None:
    """First number in an option, understanding '3.2 x 10^-19' (any times sign) and '1.6e-19'."""
    m = _NUMBER.search(text.replace(",", "").replace("\u2212", "-"))
    if not m:
        return None
    base_txt = re.match(r"[-+]?\d+(?:\.\d+)?", m.group(0))
    if base_txt is None:
        return None
    value = float(base_txt.group(0))
    if m.group(1) is not None:
        value *= 10 ** int(m.group(1))
    elif "e" in m.group(0).lower():
        value = float(m.group(0))
    return value


def _close(a: float, b: float) -> bool:
    return abs(a - b) <= max(1e-9, 0.01 * max(abs(a), abs(b)))


def numeric_problem(q: GeneratedQuestion) -> str | None:
    """Recompute a numerical answer with SymPy; None means it agrees (or is non-numerical)."""
    if not q.answer_expression:
        return None
    result = verify_math_expression(q.answer_expression)
    if not result.verified or not result.computed_value:
        return f"answer_expression not computable: {q.answer_expression[:60]}"
    try:
        expr = sympy.sympify(result.computed_value)
    except (sympy.SympifyError, TypeError, ValueError):
        return "answer_expression is not a number"
    if getattr(expr, "free_symbols", None):
        # Symbolic answer (e.g. B*omega*L**2/2): no number to check; the examiner verifies it.
        q.answer_expression = None
        return None
    try:
        value = float(sympy.N(expr))
    except (TypeError, ValueError):
        return "answer_expression is not a number"
    keyed = option_number(q.options[q.correct_index])
    if keyed is None:
        return "numerical key has no number"
    if not _close(keyed, value):
        return f"key {keyed:g} != recomputed {value:g}"
    for i, opt in enumerate(q.options):
        other = option_number(opt)
        if i != q.correct_index and other is not None and _close(other, value):
            return "a distractor also equals the answer"
    q.checks.append("sympy_recomputed")
    return None


async def _call_json(
    gateway: AIRouterGateway,
    system: str,
    prompt: str,
    *,
    temperature: float,
    max_tokens: int,
    complexity: Literal["light", "reasoning"] = "light",
    model: str | None = None,
) -> tuple[dict[str, Any] | None, str | None, str]:
    """Returns (parsed JSON object, model id, diagnostic note when nothing usable came back)."""
    res, errors = await gateway.invoke_or_fallback(
        ProviderInvocationRequest(
            system_instruction=system,
            user_prompt=prompt,
            complexity=complexity,
            model_override=model,
            response_json_schema={"type": "object"},
            max_tokens=max_tokens,
            temperature=temperature,
        )
    )
    if res is None:
        return None, None, "; ".join(str(e) for e in errors)[:300] or "provider unavailable"
    # Even valid JSON can hide LaTeX damage ("\\frac" decoded as a form feed), so always
    # restore; and repair replies that only fail because of single-backslash LaTeX.
    parsed: Any = (
        _restore_latex(res.parsed_json)
        if res.parsed_json is not None
        else parse_model_json(res.raw_text)
    )
    if isinstance(parsed, list):
        parsed = {"answers": parsed}
    if not isinstance(parsed, dict):
        note = (
            f"unparsable reply ({len(res.raw_text)} chars, {res.tokens_out} tokens"
            + (f", {res.error_note}" if res.error_note else "")
            + ")"
        )
        return None, res.model_id, note
    return parsed, res.model_id, ""


async def count_published_for_chapter(db: AsyncSession, chapter_id: UUID) -> int:
    return int(
        await db.scalar(
            select(func.count(Question.id))
            .join(QuestionVersion, QuestionVersion.id == Question.current_version_id)
            .where(
                QuestionVersion.chapter_id == chapter_id,
                Question.status == "PUBLISHED",
                Question.deleted_at.is_(None),
            )
        )
        or 0
    )


async def generate_chapter_questions(
    db: AsyncSession,
    settings: Settings,
    chapter_id: UUID,
    *,
    created_by: UUID,
    count: int = 12,
    gateway: AIRouterGateway | None = None,
) -> GenerationReport:
    ctx = await get_chapter_generation_context(db, chapter_id)
    if ctx is None:
        return GenerationReport(chapter_id, "?", count, error="chapter not found or unpublished")
    report = GenerationReport(chapter_id, ctx.chapter_title, count)
    # Long JSON answers: give these two calls more time than chat turns.
    gw = gateway or AIRouterGateway(
        settings.model_copy(
            update={"ai_request_timeout_seconds": max(settings.ai_request_timeout_seconds, 90.0)}
        )
    )

    existing_stems = list(
        (
            await db.scalars(
                select(QuestionVersion.stem_markdown)
                .join(Question, Question.current_version_id == QuestionVersion.id)
                .where(QuestionVersion.chapter_id == chapter_id, Question.deleted_at.is_(None))
                .limit(40)
            )
        ).all()
    )

    payload, report.writer_model, writer_note = await _call_json(
        gw,
        WRITER_SYSTEM,
        _writer_prompt(ctx, count, existing_stems),
        temperature=0.5,
        max_tokens=16000,
        model=settings.content_writer_model,
    )
    topics, drafts = _parse_questions(payload)
    report.written = len(drafts)
    report.topics = topics
    if not drafts:
        report.error = f"writer returned no usable questions: {writer_note or 'empty list'}"
        return report

    survivors: list[GeneratedQuestion] = []
    for i, q in enumerate(drafts):
        problem = structural_problem(q) or numeric_problem(q)
        if problem:
            report.rejected.append(f"Q{i + 1}: {problem}")
        else:
            survivors.append(q)
    if not survivors:
        return report

    # Thinking models spend output tokens on reasoning first, so the examiner needs room.
    answers: dict[int, dict[str, Any]] = {}
    examiner_note = ""
    for _attempt in range(2):
        verdicts, report.examiner_model, examiner_note = await _call_json(
            gw,
            EXAMINER_SYSTEM,
            _examiner_prompt(survivors),
            temperature=0.0,
            max_tokens=12000,
            complexity="reasoning",  # a different model from the writer (ADR-014)
        )
        answers = _parse_examiner_answers(verdicts)
        if answers:
            break
    if not answers:
        report.error = "examiner unavailable: nothing published (no unverified answer keys)" + (
            f" [{examiner_note}]" if examiner_note else ""
        )
        report.rejected.extend(f"unverified: {q.stem[:50]}" for q in survivors)
        return report

    verified: list[GeneratedQuestion] = []
    for i, q in enumerate(survivors):
        a = answers.get(i)
        choice = _choice_letter((a or {}).get("choice"))
        if a is None or a.get("valid") is False:
            report.rejected.append(f"examiner flagged invalid: {q.stem[:50]}")
        elif choice != OPTION_KEYS[q.correct_index]:
            report.rejected.append(
                f"examiner chose {choice or '?'} not {OPTION_KEYS[q.correct_index]}: {q.stem[:50]}"
            )
        else:
            q.checks.append("independent_examiner_agreed")
            verified.append(q)

    report.published = await _persist(db, ctx, verified, topics, created_by, report)
    return report


async def _persist(
    db: AsyncSession,
    ctx: ChapterGenerationContext,
    questions: list[GeneratedQuestion],
    topics: list[str],
    created_by: UUID,
    report: GenerationReport,
) -> int:
    if not questions:
        return 0
    topic_ids = await ensure_chapter_topics(
        db, ctx.chapter_id, topics + [q.topic for q in questions]
    )
    source_id, license_id = await ensure_ai_generated_source(db)
    published = 0
    now = datetime.now(UTC).isoformat()
    for q in questions:
        chash = compute_canonical_hash(q.stem, "mcq_single")
        if await db.scalar(select(Question.id).where(Question.canonical_hash == chash)):
            report.rejected.append(f"duplicate: {q.stem[:50]}")
            continue
        row = Question(
            canonical_hash=chash,
            question_type="mcq_single",
            status="PUBLISHED",
            created_by=created_by,
        )
        db.add(row)
        await db.flush()
        key = OPTION_KEYS[q.correct_index]
        qv = QuestionVersion(
            question_id=row.id,
            version_no=1,
            language_code="en",
            curriculum_version_id=ctx.curriculum_version_id,
            grade_id=ctx.grade_id,
            subject_id=ctx.subject_id,
            chapter_id=ctx.chapter_id,
            topic_id=topic_ids.get(" ".join(q.topic.split()).lower()),
            stem_markdown=q.stem,
            answer_schema_jsonb={"type": "single_choice", "option_keys": list(OPTION_KEYS)},
            correct_answer_jsonb={"correct_key": key},
            difficulty=q.difficulty,
            default_marks=Decimal("4"),
            default_negative_marks=Decimal("1"),
            estimated_seconds={"easy": 60, "medium": 120, "hard": 180}[q.difficulty],
            ai_generated=True,
            ai_metadata_jsonb={
                "generator": "question_bank.generator v1",
                "writer_model": report.writer_model,
                "examiner_model": report.examiner_model,
                "checks": q.checks,
                "answer_expression": q.answer_expression,
                "needs_human_review": True,
                "generated_at": now,
            },
        )
        db.add(qv)
        await db.flush()
        row.current_version_id = qv.id
        for k, text_ in zip(OPTION_KEYS, q.options, strict=True):
            db.add(
                QuestionOption(
                    question_version_id=qv.id,
                    option_key=k,
                    content_markdown=text_,
                    is_correct=(k == key),
                )
            )
        db.add(
            QuestionSolution(
                question_version_id=qv.id,
                language_code="en",
                solution_type="primary",
                explanation_markdown=q.explanation,
                steps_jsonb=q.steps,
                common_mistakes_markdown=q.common_mistake or None,
            )
        )
        if q.hint:
            db.add(QuestionHint(question_version_id=qv.id, hint_level=1, hint_markdown=q.hint))
        db.add(
            QuestionProvenance(
                question_id=row.id,
                source_id=source_id,
                license_id=license_id,
                source_type="ai_generated",
                is_pyq=False,
                verification_status="unverified",
            )
        )
        published += 1
    await db.commit()
    return published
