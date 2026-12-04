#!/usr/bin/env python3
"""Add the JEE Advanced / IIT-JEE question bank to the PYQ database as the jee_advanced track.

Source workbook: JEE_Advanced_PYQ_Question_Bank_Master.xlsx (sheet "JEE Advanced Official PYQs"),
one row per question from an official JEE Advanced / IIT-JEE paper, with the paper set, year and
an answer key matched to the official key ("Scheme PDF member" = official_key_matched).

Incremental and idempotent: a row is added only if its Question ID and normalised question text
are not already in ``questions``. Rows of this exam previously filed under class_12 with category
"JEE Advanced PYQ" are moved to the new track.

Usage: python scripts/import_jee_advanced.py DB_PATH WORKBOOK.xlsx [--dry-run]
"""

from __future__ import annotations

import argparse
import collections
import json
import re
import sqlite3
import sys

from python_calamine import CalamineWorkbook

from import_ncert_class_10_12 import COLUMNS, norm, rebuild_summary, to_int

TRACK = "jee_advanced"
TRACK_LABEL = "JEE Advanced (Engineering PYQ)"
SUBJECT_CODES = {"Mathematics": "JADV-MTH", "Physics": "JADV-PHY", "Chemistry": "JADV-CHM"}
_OPTION_SPLIT = re.compile(r";\s*(?=\([A-D]\)\s)")
# Matrix-match options are themselves mappings: "(A) (A) → p,q; (B) → t; (B) (A) → s; ..."
_MATRIX_SPLIT = re.compile(r";\s*(?=\([B-D]\)\s+\(A\)\s*→)")
_OPTION_LABEL = re.compile(r"^\(([A-D])\)\s*")


def split_options(raw: object) -> list[str]:
    """'(A) x; (B) y; (C) z; (D) w' -> ['x', 'y', 'z', 'w'] (empty when not lettered options)."""
    text = str(raw or "").strip()
    if not text.startswith("(A)"):
        return []
    splitter = _MATRIX_SPLIT if re.match(r"^\(A\)\s+\(A\)\s*→", text) else _OPTION_SPLIT
    parts = [_OPTION_LABEL.sub("", p.strip(), count=1) for p in splitter.split(text)]
    return parts if 2 <= len(parts) <= 6 else []


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("db")
    ap.add_argument("workbook")
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    wb = CalamineWorkbook.from_path(args.workbook)
    rows = wb.get_sheet_by_name(wb.sheet_names[0]).to_python()
    header = [str(h).strip() for h in rows[0]]
    records = [dict(zip(header, r)) for r in rows[1:] if r and str(r[0]).strip()]

    conn = sqlite3.connect(args.db)
    existing_ids = {r[0] for r in conn.execute("SELECT id FROM questions")}
    existing_text = {norm(t) for (t,) in conn.execute("SELECT question_text FROM questions")}

    added: collections.Counter[str] = collections.Counter()
    skipped: collections.Counter[str] = collections.Counter()
    batch = []
    for row in records:
        qid = str(row.get("Question ID") or "").strip()
        text = str(row.get("Question") or "").strip()
        if not qid or not text:
            skipped["missing id or text"] += 1
            continue
        if str(row.get("Published") or "").strip().lower() != "yes":
            skipped["not published"] += 1
            continue
        if qid in existing_ids or norm(text) in existing_text:
            skipped["already in database"] += 1
            continue
        exam = str(row.get("Exam Category") or "").strip()
        category = "IIT-JEE Official PYQ" if exam == "IIT-JEE" else "JEE Advanced Official PYQ"
        subject = str(row.get("Subject") or "").strip() or "General"
        raw_options = str(row.get("Options") or "").strip()
        options = split_options(raw_options)
        padded = (options + ["", "", "", ""])[:4]
        shown_text = text
        if not options and raw_options.startswith("(A)"):
            # Unusual option layout: keep the options verbatim rather than drop them.
            shown_text = f"{text}\n\nOptions: {raw_options}"
        year = str(to_int(row.get("Exam year"), 0) or "")
        batch.append(
            (
                qid, TRACK, TRACK_LABEL, category, "Class 12 / JEE", subject,
                SUBJECT_CODES.get(subject, "JADV"),
                str(row.get("Chapter") or "").strip() or "General",
                str(row.get("Topic") or "").strip(),
                str(row.get("Question type") or "").strip() or "MCQ",
                to_int(row.get("Marks"), 3),
                (str(row.get("Difficulty level") or "") or "MEDIUM").upper(),
                str(row.get("Skill") or "").strip(),
                shown_text, *padded,
                json.dumps(options, ensure_ascii=False) if options else None,
                str(row.get("Answer") or "").strip(),
                str(row.get("Explanation") or "").strip(),
                str(row.get("Paper set") or "").strip() or f"JEE Advanced {year}",
                year, 0, 0, None,
            )
        )
        existing_ids.add(qid)
        existing_text.add(norm(text))
        added[category] += 1

    moved = conn.execute(
        "SELECT COUNT(*) FROM questions WHERE exam_track = 'class_12' AND category = 'JEE Advanced PYQ'"
    ).fetchone()[0]
    print("Added:", dict(added), "total", sum(added.values()))
    print("Skipped:", dict(skipped))
    print("Moved from class_12:", moved)
    if args.dry_run:
        return 0

    conn.executemany(f"INSERT INTO questions ({COLUMNS}) VALUES ({', '.join('?' * 26)})", batch)
    conn.execute(
        "UPDATE questions SET exam_track = ?, exam_track_label = ?, "
        "category = 'JEE Advanced Official PYQ', grade = 'Class 12 / JEE' "
        "WHERE exam_track = 'class_12' AND category = 'JEE Advanced PYQ'",
        (TRACK, TRACK_LABEL),
    )
    rebuild_summary(conn, {TRACK, "class_12"})
    conn.commit()
    conn.execute("VACUUM")
    conn.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
