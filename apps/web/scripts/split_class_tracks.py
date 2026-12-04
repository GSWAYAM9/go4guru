#!/usr/bin/env python3
"""Organise the class tracks into NCERT Solutions sections and CBSE Board PYQ sections.

Result (owner request, 2026-12-05):
* class_6 ... class_12 -> "Class N NCERT Solutions" (category "NCERT Solutions" only)
* cbse_10, cbse_12     -> "Class 10/12 CBSE Board PYQ" (official board papers and the
                          board-pattern archetype sets)
Idempotent: rows already moved are left as they are.

Usage: python scripts/split_class_tracks.py DB_PATH
"""

from __future__ import annotations

import sqlite3
import sys

from import_ncert_class_10_12 import rebuild_summary

BOARD_CATEGORIES = ("CBSE Board PYQ", "CBSE Board Archetype (20 Variants)")


def main(db_path: str) -> int:
    conn = sqlite3.connect(db_path)
    for grade in (10, 12):
        moved = conn.execute(
            f"UPDATE questions SET exam_track = ?, exam_track_label = ? "
            f"WHERE exam_track = ? AND category IN ({', '.join('?' * len(BOARD_CATEGORIES))})",
            (f"cbse_{grade}", f"Class {grade} CBSE Board PYQ", f"class_{grade}", *BOARD_CATEGORIES),
        ).rowcount
        print(f"class_{grade} -> cbse_{grade}: {moved} rows")
    for grade in range(6, 13):
        conn.execute(
            "UPDATE questions SET exam_track_label = ? WHERE exam_track = ?",
            (f"Class {grade} NCERT Solutions", f"class_{grade}"),
        )
    stray = conn.execute(
        "SELECT exam_track, category, COUNT(*) FROM questions "
        "WHERE exam_track LIKE 'class_%' AND category != 'NCERT Solutions' GROUP BY 1, 2"
    ).fetchall()
    if stray:
        print("Non-NCERT rows left in class tracks:", stray)
    tracks = {t for (t,) in conn.execute("SELECT DISTINCT exam_track FROM questions")}
    conn.execute(
        f"DELETE FROM pyq_summary WHERE track_key NOT IN ({', '.join('?' * len(tracks))})",
        tuple(tracks),
    )
    rebuild_summary(conn, tracks)
    conn.commit()
    conn.execute("VACUUM")
    conn.close()
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1]))
