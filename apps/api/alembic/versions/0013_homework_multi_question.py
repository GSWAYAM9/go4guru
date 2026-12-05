"""Homework AI: staged (chunked) uploads and question-by-question results.

- homework_upload_sessions: one row per file being uploaded in chunks. Chunks live in private
  storage; this row tracks which chunks arrived so a submission can be assembled across
  several short requests (the hosting platform caps a single request body at ~4.5 MB).
- homework_evaluations.question_results_jsonb: per-question marking for submissions that hold
  many questions.

Expand-only: one new table and one new nullable column; nothing existing changes.

Revision ID: 0013_homework_multi_question
Revises: 0012_production_fixes
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0013_homework_multi_question"
down_revision = "0012_production_fixes"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "homework_upload_sessions",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("student_id", sa.Uuid(), nullable=False),
        sa.Column("original_filename", sa.String(length=255), nullable=False),
        sa.Column("declared_content_type", sa.String(length=150), nullable=True),
        sa.Column("size_bytes", sa.Integer(), nullable=False),
        sa.Column("chunk_size", sa.Integer(), nullable=False),
        sa.Column("chunk_count", sa.Integer(), nullable=False),
        sa.Column(
            "chunk_keys_jsonb",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'{}'::jsonb"),
            nullable=False,
        ),
        sa.Column("status", sa.String(length=16), server_default=sa.text("'open'"), nullable=False),
        sa.Column("submission_id", sa.Uuid(), nullable=True),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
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
        sa.CheckConstraint("status IN ('open', 'consumed')", name=op.f("ck_hw_upload_status")),
        sa.CheckConstraint("size_bytes > 0", name=op.f("ck_hw_upload_size")),
        sa.CheckConstraint("chunk_count >= 1", name=op.f("ck_hw_upload_chunks")),
        sa.ForeignKeyConstraint(
            ["student_id"],
            ["users.id"],
            name=op.f("fk_homework_upload_sessions_student_id_users"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["submission_id"],
            ["homework_submissions.id"],
            name=op.f("fk_homework_upload_sessions_submission_id_homework_submissions"),
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_homework_upload_sessions")),
    )
    op.create_index(
        "ix_hw_upload_sessions_student_created",
        "homework_upload_sessions",
        ["student_id", "created_at"],
    )
    op.add_column(
        "homework_evaluations",
        sa.Column("question_results_jsonb", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("homework_evaluations", "question_results_jsonb")
    op.drop_index("ix_hw_upload_sessions_student_created", table_name="homework_upload_sessions")
    op.drop_table("homework_upload_sessions")
