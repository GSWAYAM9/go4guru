#!/usr/bin/env python3
"""Add NCERT Class 10 and Class 12 question-and-solution workbooks to the PYQ database.

Incremental and idempotent: a row is added only if neither its Question ID nor its normalised
question text is already in ``questions`` (any track). Rows whose source or ID names ALLEN are
skipped unless --include-allen is given (AGENTS.md section 13: ALLEN material needs a written
licence; the owner confirmed one on 2026-12-05).

Labelling follows build_pyq_database.py:
* NCERT textbook and NCERT-solution rows -> category "NCERT Solutions", year "NCERT Curriculum"
  (never labelled as previous-year questions).
* Rows whose source is an official CBSE board paper -> cbse_10 / cbse_12, "CBSE Board PYQ",
  with the paper's year.
* Official NTA JEE Main / NEET-UG papers -> jee_main / neet_ug tracks ("... Official PYQ");
  official JEE Advanced papers stay in the class track as "JEE Advanced PYQ".

Usage: python scripts/import_ncert_class_10_12.py DB_PATH CLASS10.xlsx CLASS12.xlsx [--dry-run]
Reads workbooks with python-calamine (tolerates the invalid XML characters openpyxl rejects).
"""

from __future__ import annotations

import argparse
import collections
import json
import re
import sqlite3
import sys

from python_calamine import CalamineWorkbook

COLUMNS = (
    "id, exam_track, exam_track_label, category, grade, subject, subject_code, chapter, topic, "
    "question_type, marks, difficulty, skill, question_text, option_a, option_b, option_c, "
    "option_d, options_json, correct_answer, detailed_solution, source_paper, exam_year, "
    "has_variants, variant_count, variants_json"
)
TRACK_LABELS = {
    "class_10": "Class 10 NCERT Solutions",
    "class_12": "Class 12 NCERT Solutions",
    "cbse_10": "Class 10 CBSE Board PYQ",
    "cbse_12": "Class 12 CBSE Board PYQ",
    "jee_main": "JEE Main (Engineering PYQ)",
    "neet_ug": "NEET UG (Medical PYQ)",
}
# Chapter labels that are not real chapters; mapped to a clearly mixed bucket.
CHAPTER_FIXES = {"in hindi": "Mixed chapters (Hindi medium)"}


def norm(text: object) -> str:
    return re.sub(r"[^a-z0-9]+", " ", str(text or "").lower()).strip()


def clean_subject(subject: object) -> str:
    s = str(subject or "").strip() or "General"
    if "Mathematics Basic" in s or "Mathematics Standard" in s:
        return "Mathematics"
    if "English Language" in s or "English Core" in s:
        return "English"
    return s


def read_rows(path: str) -> list[dict[str, object]]:
    wb = CalamineWorkbook.from_path(path)
    rows = wb.get_sheet_by_name(wb.sheet_names[0]).to_python()
    header = [str(h).strip() for h in rows[0]]
    return [dict(zip(header, r)) for r in rows[1:] if r and str(r[0]).strip()]


def classify(
    row: dict[str, object], default_track: str, include_allen: bool = False
) -> tuple[str, str, str] | None:
    """(track, category, exam_year), or None to skip."""
    title = str(row.get("Source Title") or "")
    url = str(row.get("Source URL") or "").lower()
    blob = f"{title} {url} {row.get('Question ID')}".lower()
    if "allen" in blob and not include_allen:
        return None
    year_match = re.search(r"\b(20\d\d)\b", title)
    year = year_match.group(1) if year_match else ""
    if "jeemain.nta" in url or title.startswith("NTA JEE Main"):
        return "jee_main", "JEE Main Official PYQ", year
    if "neet.nta" in url or "NEET-UG" in title:
        return "neet_ug", "NEET UG Official PYQ", year
    if "jeeadv.ac.in" in url or "JEE Advanced" in title:
        # No JEE Advanced track in this database: kept with the class, labelled by paper.
        return default_track, "JEE Advanced PYQ", year
    if "cbse.gov.in" in url and "question-paper" in url and year_match:
        return default_track.replace("class_", "cbse_"), "CBSE Board PYQ", year_match.group(1)
    return default_track, "NCERT Solutions", "NCERT Curriculum"


def to_int(value: object, default: int) -> int:
    try:
        return int(float(str(value)))
    except (TypeError, ValueError):
        return default


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("db")
    ap.add_argument("class10")
    ap.add_argument("class12")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--include-allen", action="store_true", help="owner holds an ALLEN licence")
    args = ap.parse_args()

    conn = sqlite3.connect(args.db)
    existing_ids = {r[0] for r in conn.execute("SELECT id FROM questions")}
    existing_text = {norm(t) for (t,) in conn.execute("SELECT question_text FROM questions")}

    added: collections.Counter[str] = collections.Counter()
    skipped: collections.Counter[str] = collections.Counter()
    batch = []
    for path, track, grade in ((args.class10, "class_10", "Class 10"), (args.class12, "class_12", "Class 12")):
        for row in read_rows(path):
            qid = str(row.get("Question ID") or "").strip()
            text = str(row.get("Question Text") or "").strip()
            if not qid or not text:
                skipped["missing id or text"] += 1
                continue
            if qid in existing_ids or norm(text) in existing_text:
                skipped[f"{grade}: already in database"] += 1
                continue
            cls = classify(row, track, args.include_allen)
            if cls is None:
                skipped[f"{grade}: ALLEN (not licensed)"] += 1
                continue
            q_track, category, year = cls
            chapter = str(row.get("Chapter") or "").strip() or "General"
            chapter = CHAPTER_FIXES.get(chapter.lower(), chapter)
            source = str(row.get("Source Title") or "").strip() or f"NCERT {grade}"
            batch.append(
                (
                    qid, q_track, TRACK_LABELS[q_track], category, grade,
                    clean_subject(row.get("Subject")), str(row.get("Subject Code") or ""),
                    chapter, str(row.get("Topic") or ""),
                    str(row.get("Question Type") or "") or "Subjective / Conceptual",
                    to_int(row.get("Marks"), 2),
                    (str(row.get("Difficulty") or "") or "MEDIUM").upper(),
                    str(row.get("Skill (Bloom)") or ""), text,
                    "", "", "", "", None,
                    str(row.get("Correct Answer") or ""),
                    str(row.get("Step-by-Step Solution / Explanation") or ""),
                    source, year, 0, 0, None,
                )
            )
            existing_ids.add(qid)
            existing_text.add(norm(text))
            added[f"{q_track} / {category}"] += 1

    print("Added:", dict(added), "total", sum(added.values()))
    print("Skipped:", dict(skipped))
    if args.dry_run:
        return 0

    conn.executemany(
        f"INSERT INTO questions ({COLUMNS}) VALUES ({', '.join('?' * 26)})", batch
    )
    rebuild_summary(conn, {b[1] for b in batch})
    conn.commit()
    conn.execute("VACUUM")
    conn.close()
    return 0


def rebuild_summary(conn: sqlite3.Connection, tracks: set[str]) -> None:
    """Same aggregation as build_pyq_database.build_summary, for the touched tracks."""
    for track in tracks:
        label = conn.execute(
            "SELECT exam_track_label FROM questions WHERE exam_track = ? LIMIT 1", (track,)
        ).fetchone()[0]
        total = conn.execute("SELECT COUNT(*) FROM questions WHERE exam_track = ?", (track,)).fetchone()[0]
        subjects = [
            {"name": n, "count": c}
            for n, c in conn.execute(
                "SELECT subject, COUNT(*) FROM questions WHERE exam_track = ? "
                "GROUP BY subject ORDER BY COUNT(*) DESC",
                (track,),
            )
        ]
        chapters = [
            {"name": n, "count": c}
            for n, c in conn.execute(
                "SELECT chapter, COUNT(*) FROM questions WHERE exam_track = ? "
                "GROUP BY chapter ORDER BY COUNT(*) DESC LIMIT 50",
                (track,),
            )
        ]
        years = [
            {"year": y, "count": c}
            for y, c in conn.execute(
                "SELECT exam_year, COUNT(*) FROM questions WHERE exam_track = ? AND exam_year != '' "
                "GROUP BY exam_year ORDER BY exam_year DESC",
                (track,),
            )
        ]
        conn.execute(
            "INSERT OR REPLACE INTO pyq_summary "
            "(track_key, track_label, total_questions, subjects_json, chapters_json, years_json) "
            "VALUES (?, ?, ?, ?, ?, ?)",
            (track, label, total, json.dumps(subjects), json.dumps(chapters), json.dumps(years)),
        )


if __name__ == "__main__":
    sys.exit(main())
