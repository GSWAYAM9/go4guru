"""Quality gate for licensed exam-bank questions (ADR-023, verification pass).

The licensed bank was converted from PDFs and HTML. Some items lost symbols in conversion
(formulas, exponents, arrows, the µ of µF), some are case-study blocks whose 'options' are really
sub-questions, and some carry the wrong chapter label. Anything doubtful is dropped rather than
guessed at; only unambiguous formatting is repaired.

``gate(rec) -> (rec | None, reason)``.
"""

from __future__ import annotations

import json
import re
import zlib
from pathlib import Path

from chapter_keywords import KEYWORDS

# Chapter decisions made by reading each item (Claude review, 2026-12-05). Key: crc32 of the
# original stem; value: the chapter it belongs to, or null to drop it.
OVERRIDES: dict[str, str | None] = json.loads((Path(__file__).parent / "licensed_chapter_overrides.json").read_text())

# --- text that shows something was lost in conversion --------------------------------------
LOST = [
    re.compile(r"\b(?:of|is|and|let|where|be|than|from|for|then)\s*\n\s*(?:is|and|are|then|be|,|\.|\?|=|where|for|when|such|equals?)\b", re.I),
    re.compile(r"\b(?:let|where)\s+(?:and|is|are|then|,)\s", re.I),
    re.compile(r"\bif\s+(?:is|are|then|,)\s", re.I),
    re.compile(r"\bif\s+and\s+(?!only\b)", re.I),
    re.compile(r"\b(?:value|sum|product|projection|magnitude|expansion|coefficient|term|name for|moment \( ?s\)) of\s+(?:is|are|and|then|equals?)\b", re.I),
    re.compile(r"\b(?:of|between|by|from|to|and)\s+(?:and|is|are|then)\s+(?:is|are|equal|then|_|\d)", re.I),
    re.compile(r"\(\s*[×,]?\s*\)|\[\s*\]|\{\s*\}|(?<![\^\w])\(\s*[+\-−]\s*\)(?!\s*[-–]?\s*[A-Za-z])"),  # (+) Sucrose and ^(3 −) are real notation
    re.compile(r"=\s*\n\s*\S|=\s*(?:then|and|is|are)\b", re.I),   # "A = \n(S2)…": value lost mid-text
    re.compile(r"\(\d1/\d+\s*[+\-–−]|[+\-–−]\s*\d1/\d+\)"),          # (3^(1/2) + 5^(1/8)) flattened
    re.compile(r":\s*[A-Z]\s+[A-Z]\b\s+(?:such|be|is|defined|given|by)"),   # f : A → A, arrow lost
    re.compile(r"\w-\s+-\s*pathway", re.I),                                  # "C₄-pathway" symbol lost
    re.compile(r"\b\d+(?:\.\d+)?\s?F\s+capacitor", re.I),                    # µF lost
    re.compile(r"\b\d+(?:\.\d+)?\s?C\s+(?:charge|point charge)", re.I),      # µC lost
    re.compile(r"\b\d+(?:\.\d+)?\s+10[–\-−]\d+\b"),                         # 6000 10–10 m: × and ^ lost
    re.compile(r"\b(?:resistance|resistor|charge|capacitance|current|mass|length|radius|speed|distance|energy|velocity|field) of\s+(?:is|and|are|connected|flows|then)\b", re.I),
    re.compile(r"\bvelocity\s+m/s\b|\bgiven as\s+V/m\b|\(Take\s*\)", re.I),
    re.compile(r"\bin\s+-\s+-"),
]
# Stricter signs of removed inline maths, used for formula-heavy subjects (MAT, PHY, CHE).
FUNC = r"(?:let|be|a|an|the|of|is|are|and|if|then|where|for|from|to|with|by|in|on|at)"
STRICT = [
    re.compile(r"\b" + FUNC + r"\s+(?:of|is|are|then|,|\.)\s", re.I),          # "Let be a of", "in ion are"
    re.compile(r"\b(?:let|where|if|then)\s+(?:be|is|are|and|,)\b", re.I),
    re.compile(r"\S {2,}\S"),                                                  # gap left by a removed symbol
    re.compile(r"[({\[]\s+[\d\w]|\s+[,)}\]]"),                                # "{ 1, 0, 1}", "( x"
    re.compile(r"\b\d+\s+\d+\s+(?:matrix|matrices|grid|determinant)", re.I),   # "3 3 matrix": × lost
    re.compile(r"\b(?:Both|either)\s+and\b|\bbut\s+is\b|\btrue\s+but\s+is\b", re.I),  # A/R letters lost
    re.compile(r"=\s*$|^\s*=|^\W{0,2}$"),                                       # option is "=" or empty
    re.compile(r"\+\s?1\d[A-Z]"),                                                # "+ 12O2" for ½O₂
    re.compile(r"\b[A-Za-z]{1,3}\d(?:sin|cos|tan)|\b[A-Z]{2}\d\s*\+\s*[A-Z]{2}\d"),   # BA2sinθ, OP2+PQ2
    re.compile(r"\b\d+P\d+\s*=\s*\d+!\d+!|\b\d+C\d+\s*=\s*\d+!\d+!"),         # 6P3 = 6!3!
    re.compile(r"List\s*-\s*I+[A-Za-z]"),                                         # garbled match-the-column header
]
# Flattened fractions in option sets: e.g. 4781, 4981, 5081 (were 47/81, 49/81, 50/81).
def _fraction_options(opts: list[str]) -> bool:
    nums = [o.strip() for o in opts if re.fullmatch(r"\d{3,5}", o.strip())]
    if len(nums) < 3:
        return False
    tails = {n[-2:] for n in nums}
    return len(tails) == 1  # same "denominator" on every option


# Content that never reached the text: a blanked symbol, a missing figure or a missing list.
MISSING = [
    re.compile(r"'\s'|‘\s’|“\s”"),
    re.compile(r"\b(?:figure|diagram|fig\.)\b", re.I),
]
TRAILING_LIST = re.compile(r"following\s+(?:characteristics|features|traits|structures|statements|events|steps)\s*[.:]?\s*$", re.I)
LIST_MARKER = re.compile(r"(?:^|\s)(?:\(?[ivx]+\)|[A-E][.)]|\d[.)])\s", re.I)


# Exam-paper debris and case studies whose options are sub-questions.
DEBRIS = re.compile(r"P\.T\.O|Page \d+ of \d+|\b\d{2}-\d{2}/\d/\d\b|\b\d{2}/\d/\d\b")
MARKS_OR = re.compile(r"\s[1-5]\s+OR\s*$")  # "... 2 OR": board-paper marks left on a sub-question


# Explanations that cannot be shown: links, diagrams, exam/source names, boilerplate.
SOL_BAD = re.compile(r"https?://|\[Diagram|\[Image|\.png|\.jpg|examgoal|examside|allen|vedantu|marking scheme"
                     r"|\b(?:JEE|NEET|AIEEE|AIPMT|BITSAT)\b|\b(?:19|20)\d\d\b[^.\n]{0,30}\b(?:Shift|Session|Slot)\b", re.I)


def _clean_solution(rec: dict) -> None:
    """Keep an explanation only if it can be trusted as displayed.

    Maths, physics and chemistry explanations were converted from rich formatting and often lost
    fractions and exponents ("120216 = 59" for 120/216 = 5/9), so they are removed; the question
    and its answer key stay. Prose explanations (biology, science) stay unless they carry links,
    source or exam names.
    """
    sol = str(rec.get("solution") or "")
    if rec["chapter"][:3] in ("MAT", "PHY", "CHE") or SOL_BAD.search(sol) or len(sol.strip()) < 15:
        rec["solution"] = ""


def _fix(text: str) -> str:
    text = re.sub(r"(\d)\s?oC\b", r"\1 °C", text)                            # 70oC → 70 °C
    sup = str.maketrans("0123456789-", "⁰¹²³⁴⁵⁶⁷⁸⁹⁻")
    text = re.sub(r"×\s*10\s*[–\-−]\s?(\d+)\b", lambda m: "× 10" + ("-" + m.group(1)).translate(sup), text)
    # × 105 → × 10⁵ (an exponent whose caret was lost). "× 100" is left alone.
    text = re.sub(r"×\s*10(\d{1,2})\b", lambda m: m.group(0) if m.group(1) in ("0", "00") else "× 10" + m.group(1).translate(sup), text)
    return text


def _lost(text: str) -> str | None:
    for p in LOST:
        m = p.search(text)
        if m:
            return m.group(0)
    return None


def _pool(code: str) -> list[str]:
    subj, grade = code[:3], int(code[3:5])
    band = (11, 12) if grade >= 11 else (grade,)
    return [c for c in KEYWORDS if c[:3] == subj and int(c[3:5]) in band]


def _score(text: str, code: str) -> float:
    low = text.lower()
    s = 0.0
    for kw in KEYWORDS.get(code, []):
        if kw.startswith("re:"):
            s += 1.0 if re.search(kw[3:], low) else 0.0
        elif kw in low:
            s += 1.0 + 0.5 * kw.count(" ")
    return s


def gate(rec: dict) -> tuple[dict | None, str]:
    rec = dict(rec)
    rec["stem"] = _fix(rec["stem"])
    if rec.get("options"):
        rec["options"] = [_fix(o) for o in rec["options"]]
    text = rec["stem"] + "\n" + "\n".join(rec.get("options") or [])
    if DEBRIS.search(text):
        return None, "exam-debris"
    opts = rec.get("options") or []
    if sum(o.rstrip().endswith("?") for o in opts) >= 2 or any(MARKS_OR.search(o) for o in opts):
        return None, "case-study-options"
    if any(_lost(part.strip()) for part in [rec["stem"], *opts]):
        return None, "lost-symbols"
    if any(p.search(rec["stem"]) for p in MISSING) or (TRAILING_LIST.search(rec["stem"]) and not LIST_MARKER.search(rec["stem"])):
        return None, "missing-content"
    if rec["chapter"][:3] in ("MAT", "PHY", "CHE"):
        # Verification pass (2026-12-05): a hand-checked random sample of these items that passed
        # every rule above was still about 30% damaged (lost fractions, symbols, table cells).
        # They are excluded until a subject expert reviews them; computed templates cover these chapters.
        return None, "formula-subject-excluded"
        for part in [rec["stem"], *opts]:
            if any(p.search(part) for p in STRICT):
                return None, "damaged-maths"
        if _fraction_options(opts):
            return None, "damaged-maths"
    _clean_solution(rec)
    # Chapter re-check: the assigned chapter must not be clearly beaten by another one.
    key = format(zlib.crc32(rec["stem"].encode()), "08x")
    if key in OVERRIDES:
        if OVERRIDES[key] is None:
            return None, "reviewed-drop"
        moved = OVERRIDES[key] != rec["chapter"]
        rec["chapter"] = OVERRIDES[key]
        return rec, "reviewed-move" if moved else "reviewed-keep"
    code = rec["chapter"]
    if code in KEYWORDS:
        scores = sorted(((_score(text, c), c) for c in _pool(code)), reverse=True)
        mine = _score(text, code)
        best, top = scores[0]
        # Only overrule the source's label when the text gives it no support at all.
        if top != code and mine == 0 and best >= 2:
            # Not reviewed by hand yet: the label is doubtful, so leave the item out.
            return None, "chapter-unclear"
    return rec, "ok"
