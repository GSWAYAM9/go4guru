"""Deploy-time steps for the API (Vercel build, ADR-013/ADR-014).

Run as: python -m src.deploy
  1. Apply Alembic migrations (src.core.deploy_migrate, advisory-locked).
  2. Seed the published NCERT curriculum skeleton and exam-track syllabus mappings (idempotent).
  3. Seed the chapter question pack (idempotent, ADR-023).
  4. Seed Nilaa AI's original SAT/ACT-style practice (idempotent, ADR-039).
Lives outside src.core because seeding uses domain modules' public contracts.
"""

from __future__ import annotations

import asyncio

from src.core.config import get_settings
from src.core.database import DatabaseManager
from src.core.deploy_migrate import main as migrate_main
from src.modules.assessment.public import seed_exam_syllabi
from src.modules.curriculum.public import seed_ncert_curriculum
from src.modules.question_bank.public import seed_exam_style_questions, seed_question_pack


async def seed() -> None:
    db_mgr = DatabaseManager(settings=get_settings())
    try:
        async with db_mgr.session_factory() as db:
            result = await seed_ncert_curriculum(db)
        async with db_mgr.session_factory() as db:
            syllabus_rows = await seed_exam_syllabi(
                db, [(c.chapter_id, c.subject_id, c.exam_tracks) for c in result.chapters]
            )
        print(
            f"deploy: curriculum seeded ({result.created_rows} new rows, "
            f"{len(result.chapters)} chapters), exam syllabus rows added: {syllabus_rows}"
        )
        async with db_mgr.session_factory() as db:
            pack = await seed_question_pack(db)
        unknown = sorted(pack.unknown_chapters)
        print(
            f"deploy: question pack read {pack.read}, added {pack.inserted}, "
            f"already present {pack.skipped_existing}, invalid {pack.skipped_invalid}, "
            f"linked to chapter concepts {pack.linked_to_concepts}"
            + (f", unknown chapters {unknown}" if unknown else "")
        )
        async with db_mgr.session_factory() as db:
            style = await seed_exam_style_questions(db)
        print(f"deploy: SAT/ACT-style practice read {style.read}, added {style.inserted}")
    finally:
        await db_mgr.dispose()


def main() -> int:
    code = migrate_main()
    if code != 0:
        return code
    asyncio.run(seed())
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
