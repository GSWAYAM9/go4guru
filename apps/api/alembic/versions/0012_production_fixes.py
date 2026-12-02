"""Production fixes found while bringing the API up against a real database (ADR-013).

- quizzes.quiz_type: allow 'exam_practice', which the Exam Prep service has always written but
  the Phase 2 CHECK constraint rejected (every exam-practice launch failed with HTTP 500).

Expand-only: the constraint gains one value; nothing existing becomes invalid.

Revision ID: 0012_production_fixes
Revises: 0011_phase10_multilingual_expansion
"""

from __future__ import annotations

from alembic import op

revision = "0012_production_fixes"
down_revision = "0011_phase10_multilingual_expansion"
branch_labels = None
depends_on = None

_OLD_TYPES = (
    "'daily', 'quick', 'chapter', 'topic', 'concept', 'diagnostic', "
    "'revision', 'teacher', 'ai_generated', 'challenge', 'competition', 'institution'"
)


def upgrade() -> None:
    op.execute("ALTER TABLE quizzes DROP CONSTRAINT IF EXISTS ck_quizzes_type_valid")
    op.execute(
        "ALTER TABLE quizzes ADD CONSTRAINT ck_quizzes_type_valid "
        f"CHECK (quiz_type IN ({_OLD_TYPES}, 'exam_practice'))"
    )


def downgrade() -> None:
    # Keep existing exam-practice rows (attempts reference them): re-add the old rule NOT VALID.
    op.execute("ALTER TABLE quizzes DROP CONSTRAINT IF EXISTS ck_quizzes_type_valid")
    op.execute(
        "ALTER TABLE quizzes ADD CONSTRAINT ck_quizzes_type_valid "
        f"CHECK (quiz_type IN ({_OLD_TYPES})) NOT VALID"
    )
