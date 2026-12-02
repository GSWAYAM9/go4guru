# Architecture Decision Log (`docs/DECISION_LOG.md`)

Records significant architectural, security, legal, cost, and data decisions with trade-offs and approval state.

---

### `ADR-001` — Monorepo Tech Stack Selection (Next.js + FastAPI + PostgreSQL 18 + Redis)
- **Date:** 2026-11-26 | **Status:** Proposed (Phase 0)
- **Context:** `d:\go4guru` is greenfield (0 existing code files). Host already runs PostgreSQL 18, Node 22.16.0, pnpm 12.3.4, and Python 3.12.10.
- **Decision:** Adopt `Next.js + React + TypeScript` (`apps/web`), `FastAPI + Python 3.12 + SQLAlchemy 2.0 + Alembic` (`apps/api`), Python async workers (`apps/worker`), `PostgreSQL 18 + pgvector`, `Redis`, and `S3-compatible` storage.
- **Trade-Offs:** Unified Python backend accelerates SymPy/SciPy/Pint math verification, OCR, Excel ingestion, and AI orchestration without extra network hops, at the cost of maintaining two runtimes (Node + Python) in the monorepo.

### `ADR-002` — Modular Monolith Before Microservices
- **Date:** 2026-11-26 | **Status:** Proposed (Phase 0)
- **Context:** 16 functional domains with complex cross-domain transactions (assessment submit → outbox → mastery/revision).
- **Decision:** Build a strict modular monolith with explicit module boundaries (`import-linter`) and transactional outbox event decoupling; defer service extraction (`ai`, `classroom`, `ingestion`) until measurable scaling triggers occur.
- **Trade-Offs:** Avoids premature distributed systems complexity, network serialization overhead, and multi-repo deployment overhead while preserving clean future extraction seams.

### `ADR-003` — Quarantine of External `D:\class-*` ALLEN® PDFs
- **Date:** 2026-11-26 | **Status:** Enforced Policy (Phase 0)
- **Context:** Audit of 374 PDFs in sibling `D:\class-*` directories revealed proprietary ALLEN® branding, internal file paths, DRM `/Encrypt` flags, mislabeled filenames, and rendering defects.
- **Decision:** Quarantine all 374 files outside `d:\go4guru`; prohibit production hosting or RAG indexing without explicit written license. Seed Phase 1 with lawful curriculum hierarchy + original/OER items + user-supplied licensed `.xlsx` files.
- **Trade-Offs:** Delays ready-made content volume in Phase 1, but eliminates existential copyright/trademark infringement risk.

### `ADR-004` — Parent Access Boundary (Privacy-Preserving Summaries)
- **Date:** 2026-11-26 | **Status:** Proposed (Phase 0)
- **Context:** Platform serves minors requiring parental consent while encouraging students to ask AI tutors honest doubts without surveillance anxiety.
- **Decision:** Linked Parents access summarized progress, goals, weak topics, and assessments, and are strictly blocked in backend RBAC from reading raw `ai_messages` transcripts.
- **Trade-Offs:** Balances child psychological safety with parental oversight; specific safety/self-harm escalations handled separately via Trust & Safety workflow.

### `ADR-005` — Server-Authoritative Assessments & Outbox Learning Events
- **Date:** 2026-11-26 | **Status:** Proposed (Phase 0)
- **Context:** Client-trusted exam timers/scores and inline synchronous mastery updates fail under cheating or high load.
- **Decision:** Lock `started_at`/`expires_at` and calculate all scores exclusively on server with `Idempotency-Key`; write learning events to `outbox_events` in the same DB transaction for idempotent worker consumption.

### `ADR-006` — Pluggable Voice (`VoiceProviderInterface`) & Language Capability Registry
- **Date:** 2026-11-26 | **Status:** Proposed (Phase 0)
- **Context:** ElevenLabs selected as initial TTS/STT provider across diverse Indian languages where quality varies dramatically.
- **Decision:** Abstract all voice calls behind `VoiceProviderInterface` (with S3 caching & circuit breaker) and drive UI language/voice options truthfully from `language_capabilities` table.

### `ADR-007` — Pending User Decisions Before Coding (Phase 1+ Unblockers)
1. **Local Infra Choice:** Install Docker Desktop (`postgres+pgvector`, `redis`, `minio`) OR run Redis + pgvector via `WSL 2 Ubuntu`?
2. **Initial Question Bank / Excel Data:** Will licensed/original `.xlsx` files be provided for Phase 1 ingestion testing, or should Phase 1 start with an authored sample seed + clean Excel test fixtures?
3. **Whiteboard Engine (Needed Phase 4):** Approve commercial `tldraw` license evaluation vs zero-royalty MIT `Excalidraw`?
4. **External AI / Voice / Storage Keys (Needed Phase 3–4):** Preferred primary LLM provider (Gemini / OpenAI / Anthropic) and cloud region (`ap-south-1` / `asia-south1`).

### `ADR-008` — Phase 0 Worker Package Namespace, Baseline DDL & CI Service Scope
- **Date:** 2026-11-26 | **Status:** Accepted (Phase 0 Implementation)
- **Context:** Installing both `apps/api` (`src/`) and `apps/worker` (`src/`) as editable distributions in a single shared `.venv` caused Python module shadowing on `src.main`. Additionally, local Windows lacks `redis-server`, Docker Desktop, and `pgvector`.
- **Decision:** Place the worker Python package under `apps/worker/src/go4guru_worker/` so `apps/api` (`src.*`) and `apps/worker` (`go4guru_worker.*`) coexist cleanly in one `.venv`; keep Alembic `0001_phase0_baseline.py` scoped strictly to `audit_logs` and `outbox_events` using standard PG 18 types (`UUID`, `TIMESTAMPTZ`, `JSONB`) without premature domain tables or `pgvector` extension dependency; test PostgreSQL DDL emission offline locally while enabling full `pgvector:pg18` + `redis` live socket tests in `.github/workflows/ci.yml` (`GO4GURU_RUN_LIVE_DB_TESTS=1`).
- **Trade-Offs:** Keeps Phase 0 clean and prevents editable-install shadowing across backend packages; requires starting WSL2/Docker Redis + Postgres DB credentials locally before Phase 1 online migration runs.

### `ADR-009` — Phase 3 Native PostgreSQL 18 Hybrid Search & Truthful Unconfigured LLM Fallback
- **Date:** 2026-11-26 | **Status:** Accepted (Phase 3 Implementation)
- **Context:** Host PostgreSQL 18.3 on Windows does not bundle native `pgvector` binary files, and local/CI environments may boot without live vendor LLM API keys (`GEMINI_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`). Meanwhile, Phase 3 requires genuine hybrid search (sparse FTS + dense semantic vector RRF), server-only provider abstraction, and zero fabricated AI claims.
- **Decision:**
  1. Store `knowledge_chunks.fts_tsv` (`TSVECTOR` with GIN index) alongside `embedding_vec` (`DOUBLE PRECISION[]` normalized float vector) in PostgreSQL 18, fusing SQL `ts_rank_cd` full-text rank and SQL-prefiltered dense cosine similarity via Reciprocal Rank Fusion (`RRF`). An upgrade migration can swap `embedding_vec` to `pgvector` `vector(...) HNSW` seamlessly when targeting Linux/pgvector.
  2. Implement real HTTP adapters for `GeminiProvider`, `OpenAIProvider`, and `AnthropicProvider` (with retries, circuit-breaker failover, and rate-card cost logging). When no external vendor key is configured or external providers fail/trip circuit breakers, route explicitly to `GroundedDeterministicFallbackProvider` returning curated syllabus chunks with citations + deterministic SymPy/Pint/Chemistry verifier results, clearly flagging `is_fallback=true` and `provider="grounded_fallback"` — never pretending a live LLM generated prose without a key.
- **Trade-Offs:** Exact cosine over pre-filtered `DOUBLE PRECISION[]` rows scales cleanly to thousands of curriculum-scoped chunks per grade/subject without failing native Windows PG 18 installs; HNSW ANN via `pgvector` remains recommended at multi-million chunk scale.

### `ADR-010` — Phase 4 Whiteboard Technology Evaluation & Deterministic Canvas Architecture
- **Date:** 2026-11-26 | **Status:** Accepted (Phase 4 Implementation)
- **Context:** Evaluating `tldraw` vs `@excalidraw/excalidraw` vs a custom schema-driven renderer under React 19 + Next.js 15, strict zero-arbitrary-code security, KaTeX formula rendering, parameterized STEM diagrams (`free_body`, `circuit`, `ray_optics`, `chem_bond`, `number_line`), Cartesian graph plotting, undo/redo snapshots, and commercial licensing constraints (`ADR-007`).
- **Evaluation Summary:**
  - `tldraw` SDK v2/v3 offers strong UX but mandates a paid commercial SaaS license to remove the `made with tldraw` watermark in production and introduces custom license risk.
  - `@excalidraw/excalidraw` is MIT-licensed, but assumes browser-only bundle semantics requiring dynamic `ssr: false` shims, treats KaTeX math and structured domain diagrams as bolted-on overlays, and does not natively enforce our 12-opcode STEM graph/diagram schema.
- **Decision:** Implement an **engine-agnostic canonical 12-opcode `WhiteboardAction` schema** (`@go4guru/whiteboard-schema`) backed by a **zero-royalty React 19 SVG + HTML/KaTeX Deterministic Whiteboard Engine** (`apps/web/src/components/whiteboard-canvas.tsx`) supporting native `WRITE_TEXT`, `INSERT_FORMULA` (KaTeX `trust: false`), `DRAW_LINE`, `DRAW_ARROW`, `DRAW_SHAPE`, `DRAW_GRAPH` (deterministic coordinate plotting), `DRAW_DIAGRAM` (parameterized vector templates), rights-vetted `INSERT_IMAGE`, `HIGHLIGHT`, `ERASE`, `MOVE`, `TRANSFORM`, interactive student annotations, monotonic undo/redo stacks backed by PostgreSQL `whiteboard_events` + `whiteboard_snapshots`, `aria_summary` live accessibility feed, and clean SVG export.
- **Trade-Offs:** Zero licensing cost, full React 19/SSR compatibility, and 100% schema fidelity without executing any external/AI HTML or JS; complex freehand artistic brushes can be layered cleanly via an Excalidraw adapter later without altering DB events or APIs.

### `ADR-011` — Content-Only LLM Lesson Output with Deterministic Board Layout
- **Date:** 2026-12-01 | **Status:** Accepted
- **Context:** Live tests of `/api/whiteboard/generate-lesson` on 10 Class 6–12 / JEE / NEET topics took 42–57 s per lesson; one NEET topic silently fell back to a generic 2-stage template; a history topic received maths formulas; and keyword subject inference matched inside words ("rotational" → Mathematics). The model was asked to emit every board action with pixel coordinates, producing very large, fragile JSON.
- **Decision:** Gemini returns only compact teaching content per stage (title, narration, note, 2–3 bullets, optional KaTeX formula, optional ≤4-node flow diagram, takeaway, stage-5 checkpoint), enforced with a Gemini `responseSchema`. `apps/web/src/lib/lesson-generator.ts` validates it strictly (exactly 5 stages, ≥25-word narration, valid checkpoint, KaTeX checked server-side), lays it out deterministically on the 960×480 board (dropping optional parts rather than overflowing), and retries across models with rate-limit backoff inside a 52 s budget (`maxDuration = 60`). Formulas are requested only for genuinely quantitative topics. `inferSubjectFromTopic` now matches keywords at word starts and covers JEE/NEET terminology. Optional env overrides: `GEMINI_LESSON_MODEL`.
- **Trade-Offs:** Board visuals are now template-driven (consistent, always legible) rather than free-form model layouts; richer bespoke diagrams would need new structured diagram fields. The offline template lesson remains only as the last-resort fallback when every model attempt fails.

### `ADR-012` — Verify-and-Repair Loop for Rigorous (Class 11–12 / JEE / NEET) Lessons
- **Date:** 2026-12-02 | **Status:** Accepted
- **Context:** A live review of six JEE/NEET lessons found two with student-facing errors: a rotating-rod lesson stated ½·5·10·2² = 50 V (it is 100 V) and keyed "Zero" as the answer to a question whose answer is ½Bωl²; a Leibniz-rule lesson used a divergent integral as its worked example. AGENTS.md §9 requires deterministic verification of maths/science and capped verifier retries.
- **Decision:** (1) The model must declare every calculation as a machine-checkable `workedSteps` entry; `safe-arithmetic.ts` (a recursive-descent parser — no `eval`) recomputes each one. (2) For rigorous lessons an independent examiner call re-solves the checkpoint without the answer key and lists factual/maths errors (`VERIFIER_RESPONSE_SCHEMA`). (3) Any issue triggers exactly ONE regeneration with the corrections, then a re-check (max 2 verifier calls). (4) A checkpoint still disputed after repair is removed. (5) Rigorous lessons try `gemini-flash-latest` before lite models. The lesson carries a `quality` report (`verified`, `repaired`, `checkpointDropped`, `issuesFound`, `issuesRemaining`). Budget 80 s, route `maxDuration = 90`. Env overrides: `GEMINI_LESSON_MODEL_RIGOROUS`, `GEMINI_VERIFIER_MODEL`.
- **Trade-Offs:** One to three extra model calls per rigorous lesson (latency and cost), and more exposure to rate limits on free-tier keys. The examiner is itself an LLM — it reduces but cannot eliminate errors; issues remaining after repair are logged on the response but not yet routed to an `ai_review_queue` (needs the Python API/DB). Narrative claims not declared in `workedSteps` are checked only by the examiner.
- **Amendment (2026-12-02, after live re-test):** The stronger model took up to ~75 s to write, leaving no time for the examiner, and an unverified Carnot checkpoint keyed "14.3%" for a 25% answer while its explanation said "Wait, let's recompute". Changes: the fast model writes and the stronger model only examines; rigorous lessons reserve 30 s for the examiner (per-call timeouts 25 s writer / 22 s examiner); numerical checkpoints carry `answerExpression`/`answerValue` and the keyed option must equal the computed value; self-doubting explanations are rejected; the examiner must recompute before reporting (fewer false positives); and if no examiner can run, a rigorous lesson's checkpoint is removed rather than shown unverified.
- **Amendment 2 (2026-12-02, second live re-test):** All six lessons were examiner-checked (5–33 s); four were fully correct. Two kept one error after a single repair (a worked example saying 0.5·0.5·20·4 = "ten volts"; a stage-5 formula "F''(0) = 0" belonging to a removed checkpoint). Now: up to two repair rounds, each re-checked (≤ 3 examiner calls, i.e. max 2 verifier retries per AGENTS.md §9), keeping the version with the fewest issues; examiner "errors" whose correction says there is no error are ignored; removing a disputed checkpoint also removes stage 5's formula.

### `ADR-013` — Host the FastAPI Backend as a Second Vercel Project with a Better Auth Session Bridge
- **Status:** Accepted (2026-12-02, user-approved: "Host Python backend").
- **Context:** Every backend-driven page (Curriculum, Practice, Quizzes, Exam Prep, Homework, Tutor, Notes, Revision, Mastery, Analytics, Live Classroom) failed on the live site because `apps/api` was never hosted; the browser called `http://127.0.0.1:8000`. The web app signs users in with Better Auth (Google), whose tokens the API's JWT verifier rejected. First runs against a real PostgreSQL also exposed defects never caught because PG integration tests were skipped: an Alembic version column too short for revision `0009`, an Exam Prep quiz type rejected by a CHECK constraint, parent/mentor summaries reading non-existent contract fields, homework maths marking `x + 5 = 0 → x = 5` correct, and a verifier that could not parse `2x`.
- **Decision:**
  1. Deploy `apps/api` as its own Vercel project (Root Directory `apps/api`, FastAPI entrypoint `src.main:app` via `[tool.vercel]`). Services (beta) was rejected to avoid changing the working web project's root and to isolate backend failures from the site.
  2. The web app keeps calling same-origin `/api/v1/*`; `next.config` rewrites it to `API_ORIGIN`. No CORS or third-party cookies are involved.
  3. `src/core/better_auth_bridge.py`: a Bearer token that is not an API JWT is looked up in Better Auth's `"session"`/`"user"` tables (same Neon database). On first use an API account is provisioned by email (student by default). Privileged roles are never granted through the bridge; they still require the API's own login with TOTP MFA (AGENTS.md §7). Lookups are cached for 60 s.
  4. Serverless settings derived from Vercel's own env vars (only when unset): production `app_env`, secure cookies, trusted hosts from `VERCEL_*_URL`, `NullPool` connections, 10 s connect timeout (Neon scale-to-zero), Redis optional (in-process rate-limit fallback), `/tmp` storage. `JWT_SECRET_KEY` must always be explicit. Neon URLs (`sslmode`, `channel_binding`, `-pooler`) are normalised for asyncpg.
  5. Migrations run in the Vercel build (`python -m src.core.deploy_migrate`) under a PostgreSQL advisory lock. Migration `0012` is expand-only.
- **Trade-Offs:** Two Vercel projects to manage. Homework uploads on `/tmp` are ephemeral (evaluation is synchronous, but later file previews are lost) until object storage (Vercel Blob/S3) is configured. Rate limits are per-instance without Redis. The Live Classroom WebSocket indicator cannot pass through rewrites; the page itself works over REST.

### `ADR-014` — Seeded NCERT Curriculum Skeleton and Verified AI-Generated Practice Questions
- **Status:** Accepted (2026-12-02, user-approved: Class 11–12 + JEE/NEET first, then Class 6–12).
- **Context:** With the API hosted (ADR-013), Curriculum, Practice, Quizzes and Exam Prep loaded but were empty: no board, subject, chapter or question rows existed, and Practice had no way to choose a chapter.
- **Decision:**
  1. `curriculum/seed_data/ncert_rationalised.json` holds chapter *titles* of the rationalised NCERT books (Class 11–12 Physics, Chemistry, Mathematics, Biology: 106 chapters; no NCERT text). `python -m src.deploy` seeds it idempotently after migrations, then maps chapters to exam tracks (`exam_syllabus_chapters`) under each track's active pattern with `audit_verified=false` and a note that the mapping awaits audit against the official syllabus.
  2. `question_bank/generator.py` writes original MCQs per chapter and publishes only those that pass every check: structure (4 distinct options, one key, no "all/none of the above"); SymPy recomputation of `answer_expression` for numericals (key must match within 1%, no distractor may match); an independent temperature-0 examiner call that re-solves without the key and must pick the keyed option; canonical-hash dedup. If the examiner cannot run, nothing is published. At most one writer and one examiner call per batch (AGENTS.md §9).
  3. Questions are `PUBLISHED` with `ai_generated=true`, provenance `source_type='ai_generated'` (never PYQ; the DB constraint already forbids unverified PYQs) under a platform-owned source/license, and `ai_metadata_jsonb.needs_human_review=true` so academic reviewers can archive any of them through the existing review flow. `ai_review_queue` is tutor-message-specific, so it is not used.
  4. Generation is triggered from `/content-studio` (bulk; allowed for `question:publish` holders with MFA or emails in `CONTENT_ADMIN_EMAILS`) and on demand by any learner for an under-stocked chapter (`CONTENT_STUDENT_DAILY_GENERATIONS`, default 3 chapters/day). Practice gains a class → subject → chapter picker.
  5. Exam mocks are now restricted to the track's syllabus chapters and to the subject a section is named after (a JEE mock previously could include Biology).
- **Trade-Offs:** AI-written questions are verified by a second model plus deterministic checks, not by a human; they are labelled AI-generated and flagged for review. Class 6–10 chapter lists are not seeded yet (the new NCERT books for 6–8 must be verified first). Exam-syllabus mappings are subject-level, unaudited.
- **Amendment (2026-12-02, first live run):** A live run on "Electromagnetic Induction" published 7/10, and a manual check found 1 wrong key (rotating rod with B parallel to the axis keyed "zero" instead of ½BωL²) that the examiner had confirmed: writer and examiner were the same model with the same blind spot. Now the examiner uses the reasoning model (`gemini-3.5-flash` by default, falling back through flash and flash-lite on 404/overload), must write brief working before choosing, and is told to check vector geometry and units. Content admins can review each chapter's AI questions with keys in Content Studio and **withdraw** one (status → `ARCHIVED`, reason stored in `ai_metadata_jsonb.withdrawn`, `audit_logs` entry `question.withdrawn`); withdrawn questions leave practice, quizzes and new mocks immediately. Human review of generated chapters remains recommended before wide release.
