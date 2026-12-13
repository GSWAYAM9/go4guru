"""English-only: move every profile to English and disable other languages (ADR-038).

Data-only migration. Language rows stay in language_capabilities because glossary,
translation and evaluation tables reference them; they are switched off instead of
deleted. Downgrade re-enables nothing: a user's earlier non-English choice is not
recoverable, and re-enabling a language is a product decision, not a schema rollback.

Revision ID: 0015_english_only
Revises: 0014_student_credits
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision = "0015_english_only"
down_revision = "0014_student_credits"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        sa.text(
            """
            UPDATE user_profiles
               SET ui_language = 'en',
                   preferred_explanation_language = 'en',
                   preferred_voice_language = 'en',
                   preferred_subtitle_language = 'en',
                   preferred_question_language = 'en',
                   preferred_answer_language = 'en'
             WHERE ui_language <> 'en'
                OR preferred_explanation_language <> 'en'
                OR preferred_voice_language <> 'en'
                OR preferred_subtitle_language <> 'en'
                OR preferred_question_language <> 'en'
                OR preferred_answer_language <> 'en'
            """
        )
    )
    op.execute(
        sa.text(
            """
            UPDATE language_capabilities
               SET capability_status = 'disabled',
                   availability_status = 'disabled',
                   ui_supported = false,
                   explanation_supported = false,
                   bilingual_supported = false,
                   tts_supported = false,
                   stt_supported = false,
                   subtitle_supported = false,
                   question_supported = false,
                   answer_supported = false,
                   fallback_language_code = 'en',
                   known_limitations = 'Disabled: Nilaa AI is English-only (ADR-038).',
                   updated_at = now()
             WHERE language_code <> 'en'
            """
        )
    )


def downgrade() -> None:
    # Intentionally a no-op; see module docstring.
    pass
