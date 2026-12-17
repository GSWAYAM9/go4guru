"""Official SAT/ACT practice index and original SAT/ACT-style questions (ADR-039).

Creates official_practice_items and seeds it from
src/modules/question_bank/seed_data/official_practice_index.json.

Metadata only (exam, section, domain, skill, difficulty, format, year, the publisher's own
reference and link). No question text, options, answers or explanations are stored: College
Board and ACT host those on their own sites.

Also creates exam_style_questions for Nilaa AI's own code-generated SAT/ACT-style practice
(seeded at deploy by question_bank.seed_exam_style_questions). is_pyq is always false.

Expand-only: two new tables.

Revision ID: 0016_official_practice_index
Revises: 0015_english_only
"""

from __future__ import annotations

import json
import uuid
from pathlib import Path

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0016_official_practice_index"
down_revision = "0015_english_only"
branch_labels = None
depends_on = None

_SEED = (
    Path(__file__).resolve().parents[2]
    / "src"
    / "modules"
    / "question_bank"
    / "seed_data"
    / "official_practice_index.json"
)
_FIELDS = (
    "exam",
    "section",
    "domain",
    "skill",
    "difficulty",
    "question_format",
    "exam_year",
    "official_ref",
    "source",
    "source_label",
    "official_url",
)


def upgrade() -> None:
    table = op.create_table(
        "official_practice_items",
        sa.Column("id", sa.Uuid(), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("exam", sa.String(16), nullable=False),
        sa.Column("section", sa.String(64), nullable=False),
        sa.Column("domain", sa.String(96), nullable=False),
        sa.Column("skill", sa.String(120), nullable=False),
        sa.Column("difficulty", sa.String(16), nullable=False),
        sa.Column("question_format", sa.String(32), nullable=False),
        sa.Column("exam_year", sa.Integer(), nullable=True),
        sa.Column("official_ref", sa.String(120), nullable=False),
        sa.Column("source", sa.String(48), nullable=False),
        sa.Column("source_label", sa.String(96), nullable=False),
        sa.Column("official_url", sa.String(300), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.UniqueConstraint("exam", "official_ref", name="uq_official_practice_exam_ref"),
        sa.CheckConstraint("exam IN ('SAT', 'ACT')", name="ck_official_practice_exam"),
        sa.CheckConstraint(
            "difficulty IN ('easy', 'medium', 'hard')", name="ck_official_practice_difficulty"
        ),
    )
    op.create_index(
        "ix_official_practice_facets",
        "official_practice_items",
        ["exam", "section", "domain", "skill", "difficulty"],
    )

    op.create_table(
        "exam_style_questions",
        sa.Column("id", sa.Uuid(), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("code", sa.String(40), nullable=False),
        sa.Column("exam", sa.String(16), nullable=False),
        sa.Column("section", sa.String(64), nullable=False),
        sa.Column("domain", sa.String(96), nullable=False),
        sa.Column("skill", sa.String(120), nullable=False),
        sa.Column("difficulty", sa.String(16), nullable=False),
        sa.Column("question_format", sa.String(32), nullable=False),
        sa.Column("stem", sa.Text(), nullable=False),
        sa.Column("options_jsonb", postgresql.JSONB(), nullable=True),
        sa.Column("answer_key", sa.String(1), nullable=True),
        sa.Column("answer_value", sa.String(40), nullable=False),
        sa.Column("answer_kind", sa.String(16), nullable=False),
        sa.Column("explanation", sa.Text(), nullable=False),
        sa.Column("template", sa.String(16), nullable=False),
        sa.Column("params_jsonb", postgresql.JSONB(), nullable=False),
        sa.Column("source", sa.String(48), nullable=False),
        sa.Column("is_pyq", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.UniqueConstraint("code", name="uq_exam_style_questions_code"),
        sa.CheckConstraint("is_pyq = false", name="ck_exam_style_never_pyq"),
        sa.CheckConstraint("exam IN ('SAT', 'ACT')", name="ck_exam_style_exam"),
    )
    op.create_index(
        "ix_exam_style_facets", "exam_style_questions", ["exam", "domain", "skill", "difficulty"]
    )

    rows = json.loads(_SEED.read_text(encoding="utf-8"))
    payload = [{"id": uuid.uuid4(), **{k: r.get(k) for k in _FIELDS}} for r in rows]
    for start in range(0, len(payload), 1000):
        op.bulk_insert(table, payload[start : start + 1000])


def downgrade() -> None:
    op.drop_index("ix_exam_style_facets", table_name="exam_style_questions")
    op.drop_table("exam_style_questions")
    op.drop_index("ix_official_practice_facets", table_name="official_practice_items")
    op.drop_table("official_practice_items")
