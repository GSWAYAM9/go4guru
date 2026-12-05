"""Assemble the chapter question pack shipped with the API (ADR-023).

Order of preference for each NCERT chapter, until it holds TARGET questions:
  1. licensed  - the owner's exam bank, re-filed by chapter (classify_licensed.py output)
  2. written   - questions written by Claude (written/*.txt one per line; written/*.facts fact tables, see gen_facts.py)
  3. generated - template questions whose answers are computed in code (gen_*.py)

Every record is validated with the seeder's own rules before it is written.

Usage: python scripts/question_pack/build_pack.py <licensed.jsonl>
Writes src/modules/question_bank/seed_data/pack/{licensed,written,generated}.jsonl.gz
"""

from __future__ import annotations

import gzip
import json
import random
import sys
import zlib
from collections import Counter, defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
API = HERE.parents[1]
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(API))

import gen_chem_phys  # noqa: E402,F401
import gen_math_6_9  # noqa: E402,F401
import gen_math_10  # noqa: E402,F401
import gen_math_11  # noqa: E402,F401
import gen_math_12  # noqa: E402,F401
import gen_sci6_9  # noqa: E402,F401
import gen_sci10  # noqa: E402,F401
import gen_science  # noqa: E402,F401
import gen_sst  # noqa: E402,F401
from gen_core import fill_chapter  # noqa: E402
from gen_facts import load_facts  # noqa: E402
from licensed_gate import gate  # noqa: E402
from src.modules.question_bank.importer import compute_canonical_hash  # noqa: E402
from src.modules.question_bank.pack_seed import validate_record  # noqa: E402

TARGET = 100
SEED_JSON = API / "src/modules/curriculum/seed_data/ncert_rationalised.json"
OUT = API / "src/modules/question_bank/seed_data/pack"
WRITTEN = HERE / "written"


def chapters() -> dict[str, str]:
    data = json.loads(SEED_JSON.read_text())
    return {c["code"]: c["title"] for b in data["books"] for c in b["chapters"]}


def load_written_txt(path: Path) -> list[dict]:
    """Hand-written questions, one per line:

        CODE || stem || correct option || wrong 1 || wrong 2 || wrong 3 || explanation [|| difficulty]

    Options are shuffled deterministically (seeded by the stem) so the answer position varies.
    Lines starting with # are comments.
    """
    out = []
    for n, line in enumerate(path.read_text(encoding="utf-8").splitlines(), start=1):
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        parts = [p.strip() for p in line.split("||")]
        if len(parts) not in (7, 8):
            raise SystemExit(f"{path.name}:{n}: expected 7 or 8 fields, got {len(parts)}")
        code, stem, right, w1, w2, w3, why = parts[:7]
        diff = parts[7] if len(parts) == 8 else "medium"
        opts = [right, w1, w2, w3]
        random.Random(zlib.crc32(stem.encode())).shuffle(opts)
        out.append({"chapter": code, "type": "mcq_single", "stem": stem, "options": opts,
                    "answer": "ABCD"[opts.index(right)], "solution": why, "difficulty": diff,
                    "source": "written", "origin": {"author": "claude", "file": path.name}})
    return out


def load_jsonl(path: Path) -> list[dict]:
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]


def main(licensed_path: str) -> None:
    titles = chapters()
    groups: dict[str, list[dict]] = {"licensed": [], "written": [], "generated": []}
    per: dict[str, Counter] = defaultdict(Counter)
    bad: Counter[str] = Counter()
    seen: set[str] = set()

    def take(rec: dict, group: str) -> bool:
        if rec.get("chapter") not in titles:
            bad["unknown-chapter"] += 1
            return False
        why = validate_record(rec)
        if why:
            bad[f"{group}:{why}"] += 1
            return False
        # Same fingerprint the seeder uses, so nothing counted here is skipped at deploy.
        key = compute_canonical_hash(rec["stem"], rec["type"])
        if key in seen:
            bad[f"{group}:duplicate"] += 1
            return False
        seen.add(key)
        groups[group].append(rec)
        per[rec["chapter"]][group] += 1
        return True

    for rec in load_jsonl(Path(licensed_path)):
        rec, why = gate(rec)  # drops items damaged in conversion or with a doubtful chapter
        if rec is None:
            bad[f"licensed:{why}"] += 1
            continue
        take(rec, "licensed")
    if WRITTEN.exists():
        for path in sorted(WRITTEN.glob("*.txt")):
            for rec in load_written_txt(path):
                take(rec, "written")
        for path in sorted(WRITTEN.glob("*.facts")):
            for rec in load_facts(path):
                take(rec, "written")
        for path in sorted(WRITTEN.glob("*.jsonl")):
            for rec in load_jsonl(path):
                rec.setdefault("source", "written")
                rec.setdefault("origin", {"author": "claude"})
                take(rec, "written")
    for code in sorted(titles):
        need = TARGET - sum(per[code].values())
        if need <= 0:
            continue
        for rec in fill_chapter(code, need + 40, seed=zlib.crc32(code.encode())):
            if sum(per[code].values()) >= TARGET:
                break
            take(rec, rec.get("source", "generated"))

    OUT.mkdir(parents=True, exist_ok=True)
    for group, recs in groups.items():
        path = OUT / f"{group}.jsonl.gz"
        with gzip.open(path, "wt", encoding="utf-8", compresslevel=9) as fh:
            for rec in recs:
                fh.write(json.dumps(rec, ensure_ascii=False, sort_keys=True) + "\n")
        print(f"{group}: {len(recs)} -> {path.relative_to(API)} ({path.stat().st_size // 1024} KB)")
    if bad:
        print("rejected:", dict(bad))
    short = {c: sum(per[c].values()) for c in titles if sum(per[c].values()) < TARGET}
    print(f"chapters at {TARGET}+: {len(titles) - len(short)} / {len(titles)}")
    if short:
        print("still short:", " ".join(f"{c}={n}" for c, n in sorted(short.items())))


if __name__ == "__main__":
    main(sys.argv[1])
