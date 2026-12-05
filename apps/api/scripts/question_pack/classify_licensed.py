"""File the owner's licensed exam-bank questions under NCERT chapters (Classes 10-12).

Reads the web app's PYQ bank (SQLite), keeps only questions a quiz can mark automatically
(single-answer MCQs with four clean options, and numerical answers), drops anything broken
(garbled maths characters, missing diagrams, list/column matching tables), and files each one
under a Class 10-12 NCERT chapter code using the exam label when it is trustworthy and keyword
evidence otherwise. Ambiguous questions are dropped rather than guessed.

Usage: python scripts/question_pack/classify_licensed.py <pyq_master.db> <out.jsonl>
"""

from __future__ import annotations

import json
import re
import sqlite3
import sys
import unicodedata
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from chapter_keywords import KEYWORDS, LABEL_CANDIDATES

SEED = Path(__file__).resolve().parents[2] / "src/modules/curriculum/seed_data/ncert_rationalised.json"
SUBJECT_CODES = {"Physics": "PHY", "Chemistry": "CHE", "Mathematics": "MAT", "Biology": "BIO",
                 "Science": "SCI"}
TRACKS = ("jee_main", "jee_advanced", "neet_ug", "cbse_12", "cbse_10")

GARBLED = re.compile(r"[ᄀ-ᇿ㄰-㆏가-힣�]")
NEEDS_FIGURE = re.compile(
    r"\[diagram|https?://|<img|figure|fig\.|shown below|shown above|given graph|graph shown|"
    r"following graph|following figure|following diagram|adjoining|as shown|in the diagram|"
    r"list[- ]?i\b|list[- ]?ii|column[- ]?i\b|column[- ]?ii|match the following|"
    r"\bmatch\b.*\blist|statement[- ]?i\b.*statement[- ]?ii|which of the (following )?graph",
    re.IGNORECASE,
)
# Formatting lost in the source export makes these unreadable: "x2a2+y2b2 = 1" (was x²/a²+y²/b²),
# an empty formula ("defined by . Then"), flattened matrices "((a3bc..))" or "1√2".
LOST_FORMAT = re.compile(
    r"[a-z]\d[a-z]\d|\(\(|\{\{|\s(by|is|as|be|that|=)\s*[.,:;]\s|\d√\d|questions? (number|no)|"
    r"\b(where|if|let)\s*[,.]|^\s*[.,]",
    re.IGNORECASE,
)
# Lost superscripts in maths/physics/chemistry text: "x2" (x²), "π2", "10 26" (10⁻²⁶), "m s 1".
LOST_POWER = re.compile(
    r"[a-zπθαβλμ\)]\d(?!\d)|\b10 \d|10\s*-\s*\d|\d [a-z]+ \d\b|\u2061|\d\s+[CK]\b|"
    r"\{\(|\^\w+\w\^|\]\s*and\s*I\b"
)
# Chemical formulas or symbols dropped from the text: "passed through dil. in presence of , the".
MISSING_SYMBOL = re.compile(
    r"\s[.,;](?=\s)|\(\s*\)|^\s*(and|or|of|in|is)\b|"
    r"\b(mass|radius|length|charge|velocity|speed|frequency|wavelength|resistance|orbitals|"
    r"current|area|angle|temperature)\s+(to|is|and|from|with|at|in|moving|kept|placed|are|has)\b|"
    r"\b(of|in|with|and|dil\.|conc\.)\s*[,.](?!\d)\s|\b(with|of|and|by|to)\s+(and|or|with|by)\b",
    re.IGNORECASE,
)
ITEM_OPTIONS = re.compile(r"^\s*\(?[A-E]\)?(\s*,\s*\(?[A-E]\)?)*\s*(and|&)\s*\(?[A-E]\)?\b")
PASSAGE = re.compile(r"\[passage|comprehension|paragraph", re.IGNORECASE)


def lost_fraction(options: list[str], solution: str) -> bool:
    """Options like "13" or "4 3" that were really 1/3 or 4/3."""
    if sum(bool(re.fullmatch(r"-?\d+ \d+", o.strip())) for o in options) >= 2:
        return True
    sol = solution.replace(" ", "")
    for o in options:
        o = o.strip()
        if re.fullmatch(r"-?\d{2,4}", o):
            digits = o.lstrip("-")
            for cut in range(1, len(digits)):
                if f"{digits[:cut]}/{digits[cut:]}" in sol:
                    return True
    return False


INLINE_OPTIONS = re.compile(r"\s*\(\s*[aA1]\s*\)\s*.{1,300}?\(\s*[bB2]\s*\).*$", re.DOTALL)
OPTION_PREFIX = re.compile(r"^\s*(\(?[1-4a-dA-D][\).:]\s*|\([1-4a-dA-D]\)\s*)")
NUMERIC = re.compile(r"^-?\d+(\.\d+)?$")


def repair_math(text: str) -> str:
    """Undo a lossy import that dropped the high bit of maths italic letters (U+1D400 block).

    e.g. "푎2+푐2" was "𝑎2+𝑐2" (a2+c2). Shift back, then NFKC-normalise to plain letters.
    """
    if not text:
        return text
    out = []
    for ch in text:
        o = ord(ch)
        if 0xD400 <= o <= 0xD7FF:
            ch = unicodedata.normalize("NFKC", chr(o + 0x10000))
        out.append(ch)
    return "".join(out)


def load_chapters() -> dict[str, dict]:
    data = json.loads(SEED.read_text())
    out = {}
    for book in data["books"]:
        for ch in book["chapters"]:
            out[ch["code"]] = {"grade": book["grade"], "subject": book["subject_code"],
                               "title": ch["title"]}
    return out


def norm(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", text.lower()).strip()


def clean_option(text: str) -> str:
    return OPTION_PREFIX.sub("", (text or "").strip()).strip()


def answer_index(raw: str, options_raw: list[str], options: list[str]) -> int | None:
    a = (raw or "").strip()
    if not a:
        return None
    if re.fullmatch(r"\(?[A-Da-d]\)?", a):
        return "ABCD".index(a.strip("()").upper())
    if re.fullmatch(r"\(?[1-4]\)?", a):
        return int(a.strip("()")) - 1
    m = re.match(r"^\(([A-Da-d1-4])\)", a)
    if m:
        k = m.group(1).upper()
        return "ABCD".index(k) if k in "ABCD" else int(k) - 1
    target = norm(clean_option(a))
    hits = [i for i, o in enumerate(options) if norm(o) == target]
    if len(hits) == 1:
        return hits[0]
    hits = [i for i, o in enumerate(options_raw) if norm(o) == norm(a)]
    return hits[0] if len(hits) == 1 else None


def keyword_scores(text: str, candidates: list[str]) -> list[tuple[float, str]]:
    low = text.lower()
    scores = []
    for code in candidates:
        s = 0.0
        for kw in KEYWORDS.get(code, []):
            if kw.startswith("re:"):
                if re.search(kw[3:], low):
                    s += 1.0
            elif kw in low:
                # Specific multi-word phrases are stronger evidence than single words.
                s += 1.0 + 0.5 * kw.count(" ")
        scores.append((s, code))
    scores.sort(reverse=True)
    return scores


def classify(row: sqlite3.Row, chapters: dict[str, dict], text: str) -> tuple[str | None, str]:
    subject = row["subject"]
    scode = SUBJECT_CODES.get(subject)
    if scode is None:
        return None, "subject"
    if row["exam_track"] == "cbse_10":
        pool = [c for c, v in chapters.items() if v["grade"] == 10 and v["subject"] == scode]
    else:
        pool = [c for c, v in chapters.items() if v["grade"] in (11, 12) and v["subject"] == scode]
    label = norm(row["chapter"] or "")
    cands: list[str] | None
    key = (subject, label)
    if key in LABEL_CANDIDATES:
        cands = LABEL_CANDIDATES[key]
    else:
        same = [c for c in pool if norm(chapters[c]["title"]) == label]
        cands = same or None
    # Oversized buckets in the exam bank are not real chapter labels.
    if subject == "Biology" and label in {"the living world", "core medical curriculum",
                                          "aiims core curriculum", "knowledge and aptitude",
                                          "knowledge and aptitude current affairs"}:
        cands = None
    if cands and len(cands) == 1:
        # Trust the label only if the text does not clearly point elsewhere.
        top = keyword_scores(text, pool)
        mine = dict((c, s) for s, c in top)[cands[0]]
        if top[0][0] >= 3 and mine == 0 and top[0][1] != cands[0]:
            return None, "label-conflict"
        return cands[0], "label"
    scores = keyword_scores(text, cands or pool)
    best, code = scores[0]
    second = scores[1][0] if len(scores) > 1 else 0.0
    need = 1.0 if cands else 2.0
    if best >= need and best >= second + (0.5 if cands else 1.0):
        return code, "keywords" if not cands else "label+keywords"
    return None, "ambiguous"


def main(db_path: str, out_path: str) -> None:
    chapters = load_chapters()
    con = sqlite3.connect(db_path)
    con.row_factory = sqlite3.Row
    rows = con.execute(
        f"SELECT * FROM questions WHERE exam_track IN ({','.join('?' * len(TRACKS))}) "
        "AND question_type IN ('MCQ', 'Numerical')",
        TRACKS,
    ).fetchall()
    why: Counter[str] = Counter()
    per: Counter[str] = Counter()
    seen: set[str] = set()
    with open(out_path, "w", encoding="utf-8") as out:
        for r in rows:
            stem = repair_math((r["question_text"] or "").strip())
            if r["exam_track"] == "cbse_10":
                stem = re.split(r"\n\s*\(A\)", stem)[0].strip()  # options are repeated in the stem
            sol = repair_math((r["detailed_solution"] or "").strip())
            raw_opts = [repair_math(o or "") for o in (r["option_a"], r["option_b"], r["option_c"],
                                                         r["option_d"])]
            blob = " ".join([stem, *[o or "" for o in raw_opts]])
            if GARBLED.search(blob) or GARBLED.search(sol[:400]):
                why["garbled"] += 1
                continue
            if NEEDS_FIGURE.search(blob):
                why["figure-or-table"] += 1
                continue
            if r["question_type"] == "MCQ":
                stem = INLINE_OPTIONS.sub("", stem).strip()  # options repeated inside the stem
            if LOST_FORMAT.search(stem) or any(LOST_FORMAT.search(o or "") for o in raw_opts):
                why["lost-formatting"] += 1
                continue
            if MISSING_SYMBOL.search(stem):
                why["missing-symbol"] += 1
                continue
            opt_refs = " ".join(raw_opts)
            refers_to_items = re.search(r"\(?\b[A-Ea-e]\)?\s*[>,<&→]\s*\(?[A-Ea-e]\b", opt_refs) or any(
                ITEM_OPTIONS.match(o or "") for o in raw_opts
            )
            if refers_to_items and not re.search(r"\([Aa]\)|\b[Aa][.):]|\bA\s*-", stem):
                why["missing-items"] += 1
                continue
            if PASSAGE.search(stem):
                why["passage"] += 1
                continue
            if r["subject"] in ("Mathematics", "Physics", "Chemistry") and (
                LOST_POWER.search(stem) or any(LOST_POWER.search(o or "") for o in raw_opts)
            ):
                why["lost-powers"] += 1
                continue
            if lost_fraction([clean_option(o) for o in raw_opts], sol):
                why["lost-fractions"] += 1
                continue
            if not 15 <= len(stem) <= 1500:
                why["length"] += 1
                continue
            rec: dict = {"stem": stem}
            if r["question_type"] == "MCQ":
                opts = [clean_option(o) for o in raw_opts]
                if any(not o or len(o) > 300 for o in opts) or len({norm(o) for o in opts}) < 4:
                    why["options"] += 1
                    continue
                idx = answer_index(repair_math(r["correct_answer"] or ""), raw_opts, opts)
                if idx is None:
                    why["answer"] += 1
                    continue
                rec.update(type="mcq_single", options=opts, answer="ABCD"[idx])
            else:
                ans = (r["correct_answer"] or "").strip()
                if not NUMERIC.match(ans):
                    why["answer"] += 1
                    continue
                rec.update(type="numerical", answer=float(ans))
            key = norm(stem)
            if key in seen:
                why["duplicate"] += 1
                continue
            code, how = classify(r, chapters, blob + " " + sol[:300])
            if code is None:
                why[how] += 1
                continue
            seen.add(key)
            per[code] += 1
            rec.update(
                chapter=code,
                difficulty=(r["difficulty"] or "medium").lower() if (r["difficulty"] or "").lower()
                in ("easy", "medium", "hard") else "medium",
                solution=sol or None,
                origin={"bank_id": r["id"], "track": r["exam_track"], "paper": r["source_paper"],
                        "year": r["exam_year"], "filed_by": how},
                source="licensed",
            )
            out.write(json.dumps(rec, ensure_ascii=False) + "\n")
    print("dropped:", dict(why))
    print("kept:", sum(per.values()))
    for code in sorted(chapters):
        if chapters[code]["grade"] >= 10 and chapters[code]["subject"] != "SST":
            print(f"{code} {per[code]:5d}  {chapters[code]['title']}")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
