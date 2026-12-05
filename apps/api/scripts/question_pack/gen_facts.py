"""Questions from Claude-written fact tables (ADR-023). Labelled AI-written and flagged for review.

A ``.facts`` file holds groups of parallel facts. Each group starts with a header:

    @ CODE || group name [|| forward stem template [|| reverse stem template]]

followed by one fact per line:

    term || clue [|| difficulty]

``clue`` is a noun phrase that is true of ``term`` and of no other term in the same group, so the
other terms (or clues) of the group are safe wrong options. Each fact gives two questions:

* forward — default stem "Which term matches this description: {clue}?"; answer the term;
* reverse — default stem "In the context of {group}, {term} is"; answer the clue.
  (Naming the group keeps the stem unique when the same term appears in another chapter.)

Groups need at least four facts. Options are picked and shuffled deterministically.
"""

from __future__ import annotations

import random
import re
import zlib
from pathlib import Path

STOP = set("the a an of and or in on to for with by is are be as at from that this its it which into than "
           "their his her who what when where used make makes made".split())


def _words(text: str) -> set[str]:
    return {w for w in re.findall(r"[a-z]{4,}", text.lower()) if w not in STOP}


def giveaway(term: str, clue: str, others: list[str]) -> bool:
    """True when the clue contains the term's distinctive words, so the question tests nothing.

    Words shared with other terms of the group (e.g. "article" in Article 14 / Article 21) are not
    distinctive and are ignored.
    """
    shared = set().union(*(_words(o) for o in others)) if others else set()
    distinctive = _words(term) - shared
    return bool(distinctive) and distinctive <= _words(clue)


FORWARD = "Which term matches this description: {clue}?"
REVERSE = "In the context of {group}, {term} is"


def _cap(s: str) -> str:
    return s[:1].upper() + s[1:]


def _q(code: str, stem: str, right: str, pool: list[str], why: str, diff: str, src: str) -> dict:
    rng = random.Random(zlib.crc32(stem.encode()))
    wrong = rng.sample([p for p in dict.fromkeys(pool) if p != right], 3)
    opts = [right, *wrong]
    rng.shuffle(opts)
    return {"chapter": code, "type": "mcq_single", "stem": stem, "options": opts,
            "answer": "ABCD"[opts.index(right)], "solution": why, "difficulty": diff,
            "source": "written", "origin": {"author": "claude", "file": src}}


def load_facts(path: Path) -> list[dict]:
    groups: list[tuple[str, str, str, str, list[tuple[str, str, str]]]] = []
    for n, raw in enumerate(path.read_text(encoding="utf-8").splitlines(), start=1):
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        parts = [p.strip() for p in line.lstrip("@").split("||")]
        if line.startswith("@"):
            if len(parts) < 2:
                raise SystemExit(f"{path.name}:{n}: header needs CODE || group")
            fwd = parts[2] if len(parts) > 2 and parts[2] else FORWARD
            rev = parts[3] if len(parts) > 3 and parts[3] else REVERSE
            # A stem must not contain its own answer: forward asks with the clue, reverse with the term.
            if "{clue}" not in fwd or "{term}" in fwd or "{term}" not in rev or "{clue}" in rev:
                raise SystemExit(f"{path.name}:{n}: forward stem must use {{clue}} only, reverse stem {{term}} only")
            groups.append((parts[0], parts[1], fwd, rev, []))
            continue
        if not groups or len(parts) not in (2, 3):
            raise SystemExit(f"{path.name}:{n}: expected 'term || clue [|| difficulty]' under a header")
        groups[-1][4].append((parts[0], parts[1], parts[2] if len(parts) == 3 else "easy"))

    out: list[dict] = []
    for code, name, fwd, rev, facts in groups:
        if len(facts) < 4:
            raise SystemExit(f"{path.name}: group '{name}' has {len(facts)} facts; need at least 4")
        terms = [t for t, _, _ in facts]
        clues = [c for _, c, _ in facts]
        if len(set(terms)) != len(terms) or len(set(clues)) != len(clues):
            raise SystemExit(f"{path.name}: group '{name}' repeats a term or clue")
        for term, clue, diff in facts:
            if giveaway(term, clue, [t for t in terms if t != term]):
                continue  # the clue names its own answer: no real question in either direction
            why = f"{_cap(term)}: {clue}."
            out.append(_q(code, _cap(fwd.format(clue=clue, term=term, group=name)), term, terms, why, diff, path.name))
            out.append(_q(code, _cap(rev.format(clue=clue, term=term, group=name)), clue, clues, why, diff, path.name))
    return out
