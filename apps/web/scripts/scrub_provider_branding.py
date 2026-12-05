"""Remove third-party publisher branding from the PYQ bank.

Students must not see which coaching institute or website a solution came
from (ALLEN, Vedantu, examside). Provenance is still kept for licence
records in the internal ``source_provider`` column, which the web app never
returns to the browser.

What it does (idempotent, safe to re-run after every import):
  1. Adds ``source_provider`` if missing and fills it from ids / labels.
  2. Deletes publisher marketing rows that are not questions at all
     ("Prepared by ALLEN experts...", "What is the best solution book...").
  3. Strips brand names from source labels, solution intros, print-module
     page footers and promotional sentences in the remaining rows.
  4. Prints any brand mention still left so it can be reviewed by hand.

Legitimate science terms such as "Allen's rule" are left untouched.

Usage:  python scripts/scrub_provider_branding.py [path/to/pyq_master.db]
"""

from __future__ import annotations

import re
import sqlite3
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from import_ncert_class_10_12 import rebuild_summary  # noqa: E402

DEFAULT_DB = Path(__file__).resolve().parent.parent / "data" / "pyq_master.db"

TEXT_COLUMNS = (
    "question_text",
    "option_a",
    "option_b",
    "option_c",
    "option_d",
    "options_json",
    "correct_answer",
    "detailed_solution",
    "variants_json",
    "topic",
    "source_paper",
)

# A brand mention that is not a scientific term (Allen's rule / law) or the
# everyday "allen key/module".
BRAND = re.compile(
    r"\b(?:ALLEN|Allen|Vedantu|VEDANTU|vedantu)\b(?!\s*(?:['’]|\\u2019)s\s+(?:rule|law|Rule|Law))"
    r"(?!\s+(?:module|key|wrench|Module|Key))"
    r"|exam\s?side|examgoal\b",
    re.IGNORECASE,
)

SUBJECTS = r"(?:Mathematics|Maths|Physics|Chemistry|Biology|Science|English|Social Science|Hindi)"
SUBJECTS_RE = SUBJECTS

# Marketing rows: the "question" is a sales blurb or the answer is a
# chapter index / website FAQ.
MARKETING_QUESTION = re.compile(
    r"^\s*(?:Prepared by|Created by Expert|Why must One Consider|What is the best Solution book"
    r"|How many chapters are there in NCERT|What are the challenging chapters in)"
    r"|\b(?:ALLEN|Vedantu)\b[’']?s? (?:NCERT Solutions|experts?|experienced|subject experts|team)"
    r"|publishers like Allen|like the Allen solutions",
    re.IGNORECASE,
)
MARKETING_ANSWER = re.compile(
    r"^\s*Chapter-wise Class \d+ \w+ NCERT Solutions"
    r"|Vedantu is a reliable platform|by expert tutors at Vedantu"
    r"|on the Vedantu website|NCERT Solutions for Class \d+ Maths Chapter \d+ \w+ (?:on|by) Vedantu",
    re.IGNORECASE,
)

SUBS: list[tuple[re.Pattern[str], str]] = [
    # Solution intro line written by the importer.
    (
        re.compile(
            r"Official NCERT textbook solution from (?:Vedantu|ALLEN(?: Career Institute)?) for",
            re.IGNORECASE,
        ),
        "NCERT textbook solution for",
    ),
    # Source labels: "Vedantu NCERT Solutions - Class 6 ..." -> "NCERT Solutions - Class 6 ..."
    (re.compile(r"^(?:Vedantu|ALLEN)\s+NCERT Solutions", re.IGNORECASE), "NCERT Solutions"),
    # Importer intro lines: not official NCERT material, and "Print Module" is publisher wording.
    (re.compile(r"^Official NCERT (Class \d+ [^,\n]*?) Print Module,"), r"NCERT \1 solution,"),
    (re.compile(r"^Official NCERT "), "NCERT "),
    # Promotional tagline.
    (re.compile(r"\s*Study Material by ALLEN:[^\n]*", re.IGNORECASE), ""),
    # Image hosted on the publisher's site.
    (re.compile(r"<img[^>]*vedantu\.com[^>]*>", re.IGNORECASE), ""),
    # Broken image tag whose opening was lost: 'alt text" src="https://www.vedantu.com/..." ...>'
    (re.compile(r"[^\n]*src=\"[^\"]*vedantu\.com[^\"]*\"[^>\n]*>?", re.IGNORECASE), ""),
    # "ALLEN" typed in a symbol font (U+F041 U+F04C U+F04C U+F045 U+F04E, often followed by a
    # logo glyph), as in the footer "Physics (CBSE : Class-XI) <ALLEN>".
    (
        re.compile(
            r"\s*(?:--\s*\d+\s*of\s*\d+\s*--\s*)?"
            r"(?:" + SUBJECTS_RE + r"\s*\(CBSE\s*:\s*Class\s*-\s*[XVI]+\)\s*|NCERT Questions and\s*)?"
            r"\uf041\uf04c\uf04c\uf045\uf04e[\ue000-\uf8ff]?"
            r"(?:\s+" + SUBJECTS_RE + r"\s*\\[^\n]{0,40}?Print Module\b[^\\\n]{0,10}$)?"
        ),
        " ",
    ),
    # Footer cut off at the very end of a field.
    (re.compile(r"\s*(?:--\s*\d+\s*of\s*\d+\s*--)?[\s\uf020]*(?:\[\d+\]\s*)?\\*ADPL\s*-\s*DFS[^\n]{0,120}$"), ""),
    (re.compile(r"\s*(?:--\s*\d+\s*of\s*\d+\s*--\s*)?\\*ADPL\s*-\s*DFS\s*\\Allen\w*\s*$"), ""),
    (re.compile(r"\[Diagram:[^\]]*vedantu\.com[^\]]*\]", re.IGNORECASE), ""),
]

# Print-module footer: "-- 5 of 8 -- ALLEN Mathematics \2026 -27\Print Module \SET -2\NCERT
# \Mathematics \8th \10. Proportional Reasoning 2". The last segment is the chapter title,
# which runs straight into the next sentence, so it is removed only when it matches the
# row's own chapter (or is a "Set -N" marker).
FOOTER = re.compile(
    r"(?:--\s*\d+\s*of\s*\d+\s*--[\s\uf020]*(?:\[\d+\]\s*)?)?"
    r"(?:(?:ALLEN|\uf041\uf04c\uf04c\uf045\uf04e)\s+" + SUBJECTS + r"\s*|\\*ADPL\s*-\s*DFS\s*\\Allen\w*(?:\s*-\s*Storage)?\s*)?"
    r"(?:\\[^\\\n]{0,40}?)*\\\s*Print Module\s*(?:\\[^\\\n]*)*\\",
)
PAGE_MARK = re.compile(r"\s*--\s*\d+\s*of\s*\d+\s*--\s*")


# Where a scraped solution page carries on past the answer: everything from the first of
# these headings to the end of the field is publisher page content (benefits, FAQs, download
# prompts, related links, footer), not part of the answer.
PAGE_TAIL = re.compile(
    r"(?:\n|^|(?<=[.!?:)\]]) )\s*(?:\d+(?:\.\d+)?\s*)?(?:"
    r"Benefits of NCERT (?:Solutions?\b|[A-Za-z ]{0,20}Class \d+ Solutions)"
    r"|CBSE Class \d+ [A-Za-z ]+ Chapter \d+ Study Materials"
    r"|FAQs on NCERT Solutions"
    r"|Key Features of NCERT Solutions"
    r"|Important Topics Covered in"
    r"|NCERT Solutions for Class \d+ [A-Za-z ]+ Free PDF Download"
    r"|Privacy policy Terms and conditions"
    r"|Conclusion\s*\n+\s*NCERT Solutions?\b"
    r"|NCERT Solutions? (?:for )?Class \d+[A-Za-z ]*? (?:of Chapter \d+ )?All Exercises"
    r"|Important (?:Related )?(?:Study Material|Resources|Links)\b[^\n]{0,60}?\b(?:Links?|for|S\.\s?No)"
    r"|CBSE Class \d+ [A-Za-z ]+ Other Study Materials"
    r"|[A-Za-z0-9 ]*-?\s*Related Links\s*S\.\s?No"
    r"|Important Questions for CBSE Class \d+"
    r"|Class \d+ [A-Za-z ]+ Chapter \d+\s*:?\s*Exercises Breakdown"
    r"|Class \d+ [A-Za-z ]+ NCERT Solutions\s*[–-]\s*Chapter-?\s?wise Links"
    r"|[^\n]{0,80}Other Study Materials"
    r"|NCERT Solutions,? Class \d+ [A-Za-z ]+ Chapter-?\s?wise List"
    r"|S\.\s?No\.?\s*\n+\s*Related NCERT Solutions"
    r"|Related NCERT Solutions for Class"
    r"|(?:NCERT )?Class \d+ [A-Za-z ]+ Ch\.? ?\d+[^\n]{0,80}Other Exercises"
    r"|(?:Other )?Related Links for Class \d+"
    r"|Important Study Materials? (?:Links? )?for Class \d+"
    r"|Chapter Number\s*\n+\s*Chapter-?\s?wise NCERT Solutions"
    r")"
    # a menu heading glued straight onto the end of the answer
    r"|NCERT Solutions? (?:for )?Class \d+ [A-Za-z ]+ Other (?:Chapters|Exercises)\s*:?-?\s*(?:\n|$)"
    # or a chapter index: four or more "Chapter N" lines in a row
    r"|(?:\n+\s*Chapter\s*\d+\s*(?:[-:]\s*|\n+)[^\n]{2,90}){4,}",
    re.IGNORECASE,
)
# A trailing list of "related links" left just before such a tail: "\n\n1.\n\nClass 6 Maths ..."
RELATED_LINKS = re.compile(r"(?:\n+\d+\.?\n+[^\n]{3,90}){2,}\s*$")
MIN_ANSWER_CHARS = 40
# A line of the solution site's navigation menu.
NAV_LINE = re.compile(
    r"^\s*(?:Exercise\s*\d+(?:\.\d+)?|Miscellaneous Exercise"
    r"|NCERT Solutions?[^\n]{0,80}(?:Chapters?|Exercises?)\s*:?-?"
    r"|Chapter\s*\d+\s*[:\-–]?[^\n]{0,80}|S\.\s?No\.?|Related NCERT Solutions[^\n]*"
    r"|[^\n]{0,100}Other (?:Exercises?|Chapters)\s*:?-?|Exercise\s*\d+(?:\.\d+)?\s*-[^\n]{0,60}Solutions[^\n]*)\s*$",
    re.IGNORECASE,
)
# Menu-only lines that may trail a kept answer (not "Chapter N ..." lines, which can be content).
TRAILING_NAV = re.compile(
    r"(?:\n+\s*(?:Exercise\s*\d+(?:\.\d+)?|Miscellaneous Exercise"
    r"|NCERT Solutions?[^\n]{0,80}(?:Chapters?|Exercises?)\s*:?-?|Other Exercises?:?-?|S\.\s?No\.?)\s*)+$",
    re.IGNORECASE,
)


def cut_page_tail(text: str) -> str:
    m = PAGE_TAIL.search(text)
    head = text if not m else RELATED_LINKS.sub("", text[: m.start()])
    head = TRAILING_NAV.sub("", head)
    return head.rstrip() if head != text else text


EMBEDDED_ANSWER = re.compile(r"\s(?:(?:Ans|Answer)\s*[.:]|Solution\s*:?)\s+")


def is_menu_only(text: str) -> bool:
    """True when an answer is only the site's navigation menu (no real answer)."""
    lines = [ln for ln in text.split("\n") if ln.strip()]
    if not any(NAV_LINE.match(ln) for ln in lines):
        return False
    return sum(len(ln.strip()) for ln in lines if not NAV_LINE.match(ln)) < MIN_ANSWER_CHARS


def _norm(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", s.lower()).strip()


def strip_footers(text: str, chapter: str) -> str:
    out: list[str] = []
    pos = 0
    chap = _norm(chapter)
    for m in FOOTER.finditer(text):
        out.append(text[pos : m.start()])
        rest = text[m.end() :]
        # Drop the trailing title segment if it is the chapter name / set marker.
        tail = re.match(r"\s*(?:\d+\.\s*)?", rest)
        cut = tail.end() if tail else 0
        candidate = rest[cut : cut + len(chapter) + 12]
        set_mark = re.match(r"(?:(?:Set|SET)\s*-\s*\d+|M\s*-\s*\d+)\b", rest[cut:])
        if set_mark:
            cut += set_mark.end()
        elif chap:
            words = chap.split()
            # Walk forward word by word while the text matches the chapter title.
            consumed = 0
            for w in re.finditer(r"\S+", candidate):
                if _norm(candidate[: w.end()]) and chap.startswith(_norm(candidate[: w.end()])):
                    consumed = w.end()
                else:
                    break
            if consumed and _norm(candidate[:consumed]).split()[:1] == words[:1]:
                cut += consumed
                trailing_num = re.match(r"\s*\d\b", rest[cut:])
                if trailing_num:
                    cut += trailing_num.end()
            else:
                cut = 0
        else:
            cut = 0
        pos = m.end() + cut
        out.append(" ")
    out.append(text[pos:])
    return "".join(out)


def scrub(text: str, chapter: str) -> str:
    if not text:
        return text
    new = text
    for pat, repl in SUBS:
        new = pat.sub(repl, new)
    if "Print Module" in new:
        new = strip_footers(new, chapter)
    new = PAGE_MARK.sub(" ", new) if new is not text and "--" in new else new
    # Generic last resort for any remaining publisher name in running text.
    new = re.sub(r"\bVedantu[’']?s?\b\s*", "", new)
    new = re.sub(r"\bALLEN(?: Career Institute)?\b(?![’']s (?:rule|law))\s*", "", new)
    new = re.sub(r"[ \t]{2,}", " ", new)
    return new.strip() if new != text else text


ID_PREFIXES = (("cbse-allen-", "cbse-ncert-"), ("ncert-vedantu-", "ncert-"))


def brand_free_id(row_id: str) -> str:
    for old, new in ID_PREFIXES:
        if row_id.startswith(old):
            return new + row_id[len(old) :]
    return row_id


def provider_for(row_id: str, source_paper: str, category: str) -> str:
    rid = row_id.lower()
    sp = (source_paper or "").lower()
    if "allen" in rid or sp.startswith("allen"):
        return "allen"
    if "vedantu" in rid or sp.startswith("vedantu"):
        return "vedantu"
    if category in ("JEE Advanced Official PYQ", "IIT-JEE Official PYQ", "JEE Main Official PYQ", "NEET UG Official PYQ"):
        return "examside"
    return ""


def main(db_path: Path) -> None:
    conn = sqlite3.connect(db_path)
    cols = {r[1] for r in conn.execute("PRAGMA table_info(questions)")}
    if "source_provider" not in cols:
        conn.execute("ALTER TABLE questions ADD COLUMN source_provider TEXT NOT NULL DEFAULT ''")

    # 1. provenance
    rows = conn.execute(
        "SELECT id, source_paper, category FROM questions WHERE source_provider = ''"
    ).fetchall()
    conn.executemany(
        "UPDATE questions SET source_provider = ? WHERE id = ?",
        [(p, rid) for rid, sp, cat in rows if (p := provider_for(rid, sp, cat))],
    )

    # 1b. brand-free ids (mirror of src/lib/pyq-ids.ts; provenance is already in source_provider)
    renames = [
        (new, old)
        for (old,) in conn.execute("SELECT id FROM questions")
        if (new := brand_free_id(old)) != old
    ]
    conn.executemany("UPDATE questions SET id = ? WHERE id = ?", renames)
    if conn.execute(
        "SELECT 1 FROM sqlite_master WHERE type='table' AND name='question_variants'"
    ).fetchone():
        conn.executemany(
            "UPDATE question_variants SET parent_question_id = ? WHERE parent_question_id = ?", renames
        )

    # 2. marketing rows
    junk_rows = [
        (rid, track)
        for rid, track, q, a in conn.execute(
            "SELECT id, exam_track, question_text, correct_answer FROM questions"
        )
        if MARKETING_QUESTION.search(q or "") or MARKETING_ANSWER.search(a or "")
    ]
    junk = [rid for rid, _ in junk_rows]
    conn.executemany("DELETE FROM questions WHERE id = ?", [(j,) for j in junk])
    has_variants_table = conn.execute(
        "SELECT 1 FROM sqlite_master WHERE type='table' AND name='question_variants'"
    ).fetchone()
    if has_variants_table:
        conn.executemany(
            "DELETE FROM question_variants WHERE parent_question_id = ?", [(j,) for j in junk]
        )

    # 2b. scraped page tails after an answer; rows left with no real answer are removed
    tail_cut = 0
    no_answer: list[tuple[str, str]] = []
    for rid, track, ans, sol in conn.execute(
        "SELECT id, exam_track, correct_answer, detailed_solution FROM questions"
    ).fetchall():
        new_ans = cut_page_tail(ans) if ans else ans
        new_sol = cut_page_tail(sol) if sol else sol
        if ans and (
            is_menu_only(new_ans or "")
            or (new_ans != ans and len((new_ans or "").strip()) < MIN_ANSWER_CHARS)
        ):
            # The real answer is sometimes inside the question text after "Ans.".
            q = conn.execute("SELECT question_text FROM questions WHERE id = ?", (rid,)).fetchone()[0]
            split = EMBEDDED_ANSWER.search(q or "")
            if split and len(q[split.end() :].strip()) >= 2 and len(q[: split.start()].strip()) >= 15:
                answer = q[split.end() :].strip()
                conn.execute(
                    "UPDATE questions SET question_text = ?, correct_answer = ?, detailed_solution = ? WHERE id = ?",
                    (q[: split.start()].strip(), answer, answer, rid),
                )
                tail_cut += 1
                continue
            no_answer.append((rid, track))
            continue
        if new_ans == ans and new_sol == sol:
            continue
        if ans and len((new_ans or "").strip()) < MIN_ANSWER_CHARS:
            no_answer.append((rid, track))
            continue
        conn.execute(
            "UPDATE questions SET correct_answer = ?, detailed_solution = ? WHERE id = ?",
            (new_ans, new_sol, rid),
        )
        tail_cut += 1
    conn.executemany("DELETE FROM questions WHERE id = ?", [(r,) for r, _ in no_answer])
    junk_rows += no_answer
    junk += [r for r, _ in no_answer]

    if junk_rows:
        rebuild_summary(conn, {track for _, track in junk_rows})

    # 3. text scrub
    select_cols = ", ".join(TEXT_COLUMNS)
    updates = 0
    for row in conn.execute(f"SELECT id, chapter, {select_cols} FROM questions").fetchall():
        rid, chapter, *values = row
        changed = {}
        for col, val in zip(TEXT_COLUMNS, values):
            if isinstance(val, str) and (
                BRAND.search(val) or "Print Module" in val or "ADPL" in val or "\uf041\uf04c\uf04c" in val or val.startswith("Official NCERT ")
            ):
                new = scrub(val, chapter or "")
                if new != val:
                    changed[col] = new
        if changed:
            sets = ", ".join(f"{c} = ?" for c in changed)
            conn.execute(f"UPDATE questions SET {sets} WHERE id = ?", (*changed.values(), rid))
            updates += 1
    conn.commit()

    # 4. report leftovers
    left = []
    for row in conn.execute(f"SELECT id, {select_cols} FROM questions"):
        rid, *values = row
        for col, val in zip(TEXT_COLUMNS, values):
            if isinstance(val, str):
                m = BRAND.search(val) or re.search(r"Print Module|ADPL|Allendigital", val)
                if m:
                    left.append((rid, col, val[max(0, m.start() - 50) : m.end() + 50]))
    print(f"ids renamed: {len(renames)}")
    print(f"page tails cut: {tail_cut}; rows with no real answer deleted: {len(no_answer)}")
    print(f"marketing rows deleted: {len(junk)}")
    print(f"rows scrubbed: {updates}")
    left = [item for item in left if "examgoal.net" not in item[2]]
    print(f"brand mentions left in text (figure URLs excluded, they are proxied): {len(left)}")
    for item in left[:40]:
        print("  ", item)
    conn.execute("VACUUM")
    conn.close()


if __name__ == "__main__":
    main(Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_DB)
