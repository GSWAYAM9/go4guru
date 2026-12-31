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
- **Amendment (2026-12-03, Classes 6–10):** The seed now also carries Classes 6–10 Science, Mathematics and Social Science (209 chapters; 315 in total). Classes 6–9 use the new NCF-SE 2023 books in use for 2026-27 (Curiosity, Ganita Prakash Parts 1–2, Exploring Society: India and Beyond Parts 1–2, Exploration, Ganita Manjari Parts 1–2, Understanding Society: India and Beyond); Class 10 keeps the rationalised books (new Class 10 books are expected from 2027-28). Chapter titles were checked against current publisher/study-site listings, not an official NCERT index, so a title may need a spelling fix; codes (`SCI06-01`, `MAT07-09`, `SST10-21`) number continuously across a book's parts. New subjects `SCI` (Science) and `SST` (Social Science, discipline `social_science`). Classes 6–10 get **no exam-track mapping**: `CBSE_BOARD` is the Class 12 board mock, and mapping Class 10 into it would mix grades. Class 10 "Consumer Rights" is left out (project work, not examined). The writer prompt now sets a Class 9–10 board level and a Class 6–8 age-appropriate level, and forbids references to textbook pages, figures or activities. Content Studio gained "Class 9–10" and "Class 6–8" batches.
- **Amendment (2026-12-03, live batch):** In the first live batch about a third of writer replies were unparsable, mostly in chemistry: `\uparrow`/`\underline` are invalid JSON `\u` escapes, and some replies had text after the JSON. The parser now repairs escapes one sequence at a time (so a reply mixing `\\left` and `\left` is not broken further), doubles `\u` not followed by four hex digits, restores `\nu`/`\neq`/`\nabla`-style commands that decode to a newline, ignores trailing text, and keeps the complete questions of a reply cut off mid-list. Content Studio now runs four chapters in parallel (two attempts per chapter per session, then a second pass for chapters below target) instead of one at a time.
- **Amendment (2026-12-04, shared JSON repair):** The LaTeX-tolerant JSON parser moved from the question generator to `src/modules/ai/json_repair.py` and is now used by every provider reply (`_try_parse_json`). The AI Tutor previously showed students raw JSON with broken formulas (`textForce`, `times`) whenever the model wrote single-backslash LaTeX; a reply that still cannot be parsed now shows only its `answer_markdown` text, never the JSON wrapper.

### ADR-015 — Private object storage on Vercel Blob (2026-12-04)

**Context.** Homework pages, Excel import originals and cached lesson audio were written with `LocalPrivateStorage`. On Vercel the only writable directory is `/tmp`, which is per-instance and lost between invocations, so uploaded homework could disappear and later reads returned `HOMEWORK_FILE_MISSING_IN_STORAGE`.

**Decision.** `src/core/storage.py` exposes one async interface (`put_immutable`, `read`) with two backends, chosen by `get_private_storage(settings)` / `STORAGE_BACKEND` (`auto` | `local` | `vercel_blob`):
- `VercelBlobPrivateStorage` — a **private** Vercel Blob store (`vercel-blob` Python SDK). Objects are uploaded with `access="private"`, never public, under `private/<key>`; `allow_overwrite=False` keeps keys immutable (keys embed the SHA-256, so an "already exists" reply is treated as success). Reads go only through the existing authenticated API routes, which check ownership first; no public or signed URLs are created.
- `LocalPrivateStorage` — unchanged directory backend for development, tests and self-hosting.
`auto` selects Vercel Blob when `VERCEL` is set and a Blob store is connected (`BLOB_STORE_ID` with the per-request OIDC token, or `BLOB_READ_WRITE_TOKEN`); otherwise it stays local and logs once that storage is not durable. `VercelRequestHeadersMiddleware` (Vercel only) places the request headers in the SDK's context so the OIDC token can be used; headers are never logged. No credentials are configured in code.

**Also.** Vercel caps request bodies at ~4.5 MB while the homework form allowed 10 MB per file. The web app now re-encodes photos above ~0.9 MB as JPEG with the longest side at 2000 px (EXIF orientation respected) and refuses uploads still above 4 MB with a clear message. Server-side limits and file sanitisation are unchanged.

**Consequences.** Requires a private Blob store connected to the `go4guru-api` Vercel project (Storage → Create → Blob → Private). Existing files written to `/tmp` before this change are not migrated (they were not durable). Blob usage is billed per Vercel's Blob pricing. Satisfies AGENTS.md §3/§7 intent (private bucket, access only through authorised routes); S3/R2 remains a possible third backend behind the same interface.

### ADR-016 — Content Studio removed (2026-12-04)

**Decision (owner request).** The Content Studio feature from ADR-014 is removed end to end: the `/content-studio` page and chapter-review panel, its menu entry, the Practice "Generate verified practice questions" button and Content Studio link, the five `/api/v1/content-studio/*` endpoints, the AI question generator (`question_bank/generator.py`), the student on-demand generation quota, the `CONTENT_ADMIN_EMAILS` / `CONTENT_TARGET_PER_CHAPTER` / `CONTENT_STUDENT_DAILY_GENERATIONS` / `CONTENT_WRITER_MODEL` settings, the generator-only curriculum and content helpers, and their tests. ADR-014's generation, review and withdraw parts are superseded; its curriculum seed and exam-syllabus mapping stay.

**Kept, by owner decision.** The ~2,400 questions Content Studio already published stay in the question bank (still `ai_generated=true`, `is_pyq=false`, `needs_human_review`), so Practice, Quizzes and mocks keep working. Their audit-log entries and chapter topics stay. Content Studio never had its own tables, so there is no migration and no schema change (expand-only rule respected).

**Replacement.** Practice's chapter picker used the Content Studio status endpoint; it now uses `GET /api/v1/questions/chapters` (any caller with question read permission), which returns published chapters with their published question counts. The shared LaTeX-tolerant JSON parser (`ai/json_repair.py`, ADR-015 era) stays because the AI Tutor uses it.

**Consequences.** New questions now come only from the Excel importer or other authoring paths; chapters without questions show a plain empty state. Leftover `CONTENT_*` environment variables in Vercel are ignored (settings use `extra="ignore"`) and can be deleted from the project at any time.

### ADR-017 — NCERT Class 10/12 solutions added to the PYQ bank (2026-12-04)

`apps/web/scripts/import_ncert_class_10_12.py` adds rows from the owner's `NCERT_Class_10/12_Questions_and_Solutions.xlsx` that are not already in `data/pyq_master.db` (matched by Question ID or normalised question text, across all tracks): **4,110 added** (Class 10: 1,429; Class 12: 2,676; JEE Main: 3; NEET UG: 2). 30,000 rows were already present and were not touched.
- **Labelling.** NCERT textbook and NCERT-solution rows use category `NCERT Solutions` and year `NCERT Curriculum`, as for Classes 6–9 and 11; they are never labelled previous-year questions. Only rows whose source is an official paper (cbse.gov.in, jeemain.nta.nic.in, neet.nta.nic.in, jeeadv.ac.in) get a PYQ category and the paper's year.
- **Rights.** 1,256 ALLEN-sourced rows were **skipped** (AGENTS.md §13). 2,241 Vedantu NCERT Solutions rows were **included on the owner's statement that they hold the rights**; their source is shown on each question.
- **Open issue.** 2,164 ALLEN-sourced rows (Classes 6–9 and 11) were already in the database before this import; they conflict with §13 and await an owner decision.
- The vendor workbook contains invalid XML characters that openpyxl rejects, so the script reads it with `python-calamine` (a script-only dependency).
- **Amendment (2026-12-04, JEE Advanced):** `apps/web/scripts/import_jee_advanced.py` adds a new `jee_advanced` track (label "JEE Advanced (Engineering PYQ)") from the owner's `JEE_Advanced_PYQ_Question_Bank_Master.xlsx`: 3,668 questions from 79 official JEE Advanced / IIT-JEE papers (2006–2026), categories `JEE Advanced Official PYQ` (1,510) and `IIT-JEE Official PYQ` (2,158), each with paper set, year and an answer key the workbook marks as matched to the official key. The 2 JEE Advanced rows filed under `class_12` by the NCERT import moved to the new track (3,670 total). Lettered options are split into `option_a..d` (matrix-match layouts handled; 4 irregular rows keep their options verbatim in the question text). The workbook's paper and solution links point to questions.examside.com and its figures to the examgoal CDN, the same third-party source as the existing JEE Main data: hosting rights for the explanations and figures should be confirmed (AGENTS.md §13) before a public launch.
- **Amendment (2026-12-04, diagrams):** Imported questions mark figures as `[Diagram: label (https://…)]`, which the PYQ card showed as raw text (1,582 JEE Main and ~680 JEE Advanced questions). `PyqRichText` now renders them as lazy-loaded images (https links only, `referrerPolicy="no-referrer"`). The solution panel heading "Verified Official Solution & Explanation" became "Answer & Explanation", since NCERT-solution explanations are not official.

### ADR-018 — PYQ bank sections, ALLEN licence, compressed storage (2026-12-05)

- **Sections (owner request).** The class tracks are reorganised into 9 sections: NCERT Solutions for Classes 6–12 (`class_6` … `class_12`, category `NCERT Solutions` only) and CBSE Board PYQ for Class 10 and 12 (new `cbse_10`, `cbse_12`, holding the official board-paper questions and the board-pattern archetype sets). JEE Main, JEE Advanced and NEET UG are unchanged. `scripts/split_class_tracks.py` performs the move (idempotent); the page groups tabs as Competitive exams / CBSE Board PYQ / NCERT Solutions (`src/lib/pyq-tracks.ts`).
- **Licences (owner statement, 2026-12-05).** The owner confirmed they hold the rights to the ALLEN, Vedantu and examside.com/examgoal material. The 2,164 existing ALLEN rows stay, and the 1,256 ALLEN NCERT-solution rows skipped earlier were imported (`import_ncert_class_10_12.py --include-allen`). This supersedes the ALLEN quarantine in AGENTS.md §13 for this content on the owner's word; the licence documents should be kept on file.
- **Storage.** The 88 MB SQLite bank is committed as `data/pyq_master.db.br` (Brotli, ~12 MB) instead of the raw file, which was approaching GitHub's 100 MB per-file limit. `scripts/pyq-db.mjs ensure` unpacks it before `dev`, `build` and tests (vitest global setup); `pnpm pyq:pack` re-compresses after an import. Chosen over Git LFS because each Vercel build would otherwise download ~90 MB from GitHub's LFS quota. The raw `.db` is git-ignored.

### ADR-019 — Publisher names hidden from students (2026-12-05)

**Decision (owner request).** Students must not see that a question or solution came from ALLEN, Vedantu or examside. This supersedes ADR-017's "their source is shown on each question". Provenance is kept internally for licence records.
- **Data.** `apps/web/scripts/scrub_provider_branding.py` (idempotent; run after every import, then `pnpm pyq:pack`):
  - records each row's provider in a new internal column `questions.source_provider` (`allen` 3,352, `vedantu` 4,056, `examside` 23,675);
  - renames ids that carried a brand (`cbse-allen-…` → `cbse-ncert-…`, `ncert-vedantu-…` → `ncert-…`, 3,847 rows; no collisions);
  - deletes 64 rows that were publisher marketing blurbs or website FAQs, not questions ("Prepared by ALLEN experts…", chapter-index answers, "What is the best solution book…");
  - strips brand text from source labels, solution intro lines, ALLEN print-module page footers (three layouts, including "ALLEN" set in a symbol font) and promotional sentences. Scientific terms such as "Allen's rule" are kept.
  - Solution intro lines also drop the word "Official": "Official NCERT … solution" became "NCERT … solution", since these are not official NCERT material.
- **App.**
  - The web app returns only named fields, so `source_provider` never reaches the browser.
  - PYQ figures on the examgoal CDN (examside's image host) are rewritten to go4guru's own `/api/pyq/figure/<key>/<path>` route (`src/lib/pyq-figures.ts`). That route fetches only allow-listed hosts and plain file paths, returns only images up to 5 MB, and is cached at the CDN for a year. Exported practice sheets use absolute links.
  - Bookmarks saved under old ids are mapped to the new ids (`src/lib/pyq-ids.ts`), and the question endpoint accepts old ids.
- **Counts after the scrub.** 46,224 questions in total. NCERT Solutions: Class 12 3,837, Class 11 3,055, Class 9 1,142, Class 6 1,126. Other sections are unchanged.
- **Amendment (2026-12-05, scraped page content):** Many NCERT-solution answers imported from solution websites carried the rest of the web page after the answer (benefits, FAQs, "Free PDF Download", related-link tables, chapter menus, "Privacy policy" footers). The scrub script now:
  - cuts each answer at the first of these page headings (266 answers trimmed);
  - deletes 178 rows whose only "answer" was a site menu or heading. Almost all of their "questions" were sales bullets ("Boosts confidence: …");
  - rescues 13 rows whose real answer sat in the question text after "Ans." or "Solution".

  Only NCERT Solutions sections changed. Counts: Class 10 1,437, Class 9 1,134, Class 8 1,000, Class 7 784, Class 6 1,067; total 46,046. Some promotional sentences inside otherwise real answers may remain; the script reports none of the known headings.

### ADR-020 — Homework AI for large, multi-question homework (2026-12-05)

**Context.** Students upload whole worksheets: many questions, many pages, as photos, scanned PDFs or Word files. The previous flow had five problems:
- It sent every file in one request. Vercel caps a request body at about 4.5 MB, so the advertised 10 MB limit was unreachable.
- It read a whole multi-page PDF in one 1,500-token OCR call, which truncated long PDFs.
- It rejected any PDF carrying a script (for example, Adobe Scan adds an auto-print action).
- It accepted only images and PDF.
- It marked the text as a single question.

**Decision.**
1. **Staged flow.** The browser drives these steps, each one a short request:
   - `POST /homework/uploads` starts an upload; `PUT /uploads/{id}/chunks/{n}` sends 3 MB chunks.
   - `POST /submissions/staged` validates the files and splits them into pages, which start as pending.
   - `POST /submissions/{id}/pages/{n}/read` reads one page. The browser runs three at a time and retries `503 AI_READER_BUSY` after a pause.
   - `POST /submissions/{id}/evaluate` marks every question; each call is a new attempt.

   The one-request multipart endpoint stays, for small uploads and existing callers; it reads pages in parallel.
2. **Formats.**
   - Photos (JPEG/PNG/WebP).
   - PDF: rewritten page by page with **pypdf**. Document actions, JavaScript, attachments, page actions and annotations are dropped, then the result is re-checked for active content. Each page is read separately. A PDF that pypdf cannot parse is accepted whole only if the byte scan finds no active content.
   - **Word .docx**: text, tables and equations are read, and embedded pictures become pages with EXIF stripped. A ZIP entry-count and size cap protects against zip bombs, XML with a DTD or entities is refused, and macro files (.docm) are refused.
   - **.txt**.
   - Old .doc/.odt get a clear "save as .docx or PDF" message.
3. **Limits.**
   - 10 MB per homework in total.
   - 40 logical pages: PDF pages, photos, Word pictures and Word text parts.
   - 20 files.
   - 60 questions marked; extra questions are reported, not dropped silently.
   - Photos are compressed in the browser first.
4. **Question-by-question marking** (`multi_evaluator.py`).
   - The page reader returns the page's questions with the student's answers. Typed text is split by the AI, with a numbered-line rule splitter as fallback.
   - Items are merged across pages: continuations, and answer sheets written separately from the question paper, are matched by label.
   - The deterministic SymPy/unit/equation verifiers run per question, and their findings go to the model as ground truth.
   - Questions are marked in parallel batches of 5.
   - Results are validated:
     - status and score are clamped;
     - error categories are checked against the subject taxonomy;
     - the answer is removed from hints (anti-spoiler);
     - output passes the safety screen;
     - when a verifier check fails on an answer the AI called correct, it is downgraded.
   - If the AI cannot mark a maths/physics/chemistry question, the rule-based verdict is used and labelled. Otherwise the question is honestly `not_marked`, with a Re-check button.
   - Per-question answers and worked solutions are redacted from the API until the student confirms "reveal solution".
5. **Storage and schema.**
   - Each logical page is stored once as private media, so a page read does not re-download the whole file.
   - Upload chunks are deleted after assembly.
   - Migration `0013` (expand-only) adds `homework_upload_sessions` and the nullable `homework_evaluations.question_results_jsonb`.
   - Existing single-question evaluations are unchanged.

**Consequences.**
- AI use grows with homework size: about one Gemini call per page plus one per 5 questions. On the free tier, large homework can hit the per-minute or daily quota; pages then wait and retry, and questions may show "not marked yet" until Re-check.
- Hosting stays on Vercel Hobby. No request is long-running except marking, which is batched in parallel.
- **Amendment (2026-12-05, live check fixes):** The first live run, with a 3-page PDF and a Word file in one homework, showed four problems. All are fixed:
  1. Questions from different files that share numbers (1, 2, 3) were merged. Merging is now file-aware:
     - a continuation never crosses files;
     - a repeated label joins an earlier question only if that question is still unanswered and the new item has no question text or repeats the same question;
     - otherwise it is a new question, and repeated labels get a suffix.
  2. A per-question subject guess with weak keyword evidence now falls back to the homework's main subject.
  3. On the Gemini free tier, marking got HTTP 429 right after the pages were read. Now:
     - a batch waits 8 s and retries once;
     - batches are 6 questions with concurrency 2;
     - Re-check reuses already-marked results and only marks `not_marked` questions;
     - the browser re-checks once automatically after 20 s.
  4. Adobe Scan PDFs attach a JSON file to every page (`/AF`). Page `/AF` entries are now removed with page actions and annotations. The user's real 9-page Adobe Scan PDF now validates and splits in 0.1 s.
- **Amendment (2026-12-05, second live check):** The Gemini free daily quota ran out, so the rule-based fallback did most of the marking. That exposed two problems, both now fixed:
  - **Wrong verdicts from the fallback.** It marked a correct factorised answer "incorrect", because "verified" only meant a step was solvable. It now judges only the student's own steps:
    - a step with unknowns must keep the question's solution set;
    - pure number facts and chemical equations are judged directly;
    - wordy or partial expressions give no verdict, so the question stays "not marked".
  - **Page titles counted as unanswered questions.** Unlabelled, unanswered short lines without a question word (for example "Class 9 Maths Worksheet") are now skipped.

---

## ADR-021: Chapter lists follow the student's class, subject and textbook order

- **Date:** 2026-12-05
- **Status:** Accepted
- **Context:** The dashboard's "All chapters" link opened the curriculum explorer with every class mixed together (books sorted by title, so "NCERT Biology Class 11" came first for a Class 12 Physics student). The dashboard itself listed a short hand-picked chapter set per grade band, so Class 12 Physics showed Class 11 mechanics chapters. AGENTS.md §10 forbids hard-coded syllabus trees in the UI.
- **Decision:**
  - `GET /api/v1/curriculum/tree` orders books by class number, subject (Physics, Chemistry, Mathematics, Biology, Science, Social Science, then others) and title in natural order.
  - `/curriculum` reads `?class=` and `?subject=` (`subject=all` for every subject), otherwise defaults to the class and first subject from the student's sign-up; chapters are numbered in book order and topics are collapsed by default.
  - The dashboard builds its chapters from the published tree for the student's class (`lib/curriculum-chapters.ts`). The hand-picked set remains only for subjects with no published textbook.
  - The hand-picked 1-question checks are attached only to the NCERT chapter they belong to, through an explicit class/subject/chapter map; other chapters show no Quick check rather than an invented question.
- **Consequences:** Saved dashboard mastery for the old hand-picked chapter ids no longer appears for subjects that now use textbook chapters (ids changed to `curriculum-<chapter id>`). Fewer chapters offer Quick check until more reviewed checks are written.

---

## ADR-022: Live Classroom page removed; Live Whiteboard is the lesson experience

- **Date:** 2026-12-05
- **Status:** Accepted
- **Context:** The owner asked to remove Live Classroom. It duplicated the Live Whiteboard (AI lessons with voice doubts), which is the lesson experience students use.
- **Decision:**
  - The "Live Classroom" menu entry and landing-page links are removed; landing links point to `/whiteboard`.
  - `/classroom` now redirects to `/whiteboard`, so old links and bookmarks still work.
  - The classroom page UI, its unit test and the Phase 4 classroom end-to-end test are deleted.
  - The backend classroom API (`/api/v1/classroom/*`, voice provider, lesson artifacts) is kept unchanged: no data is dropped and it can be re-enabled by restoring the page from git history.
- **Consequences:** F-022's standalone classroom UI is retired; synchronized lessons continue in the Live Whiteboard.

## ADR-022a: AI tutor waits longer and falls back to the lighter model on timeout

- **Date:** 2026-12-05
- **Context:** The tutor showed the grounded fallback for "what is integration?". A live retry of the same question took 22.4 s on `gemini-flash-latest`, against a 25 s per-call timeout; a timeout raised straight out of the retry chain, so the lighter model was never tried.
- **Decision:** The default AI call timeout is 45 s, and a timeout on one Gemini model moves on to the next model in the chain (ending with `gemini-flash-lite-latest`) instead of failing the turn.

---

## ADR-023: Chapter question pack — at least 100 auto-marked questions per NCERT chapter

- **Date:** 2026-12-05
- **Status:** Accepted (in progress: 164 of 315 chapters complete in the first batch)
- **Context:** The owner asked for at least 100 quiz questions in every chapter of Classes 6–12. The bank had questions in only some chapters (e.g. Class 12 "Relations and Functions" had 0). The owner chose "re-sort the licensed bank + AI top-up" and asked that Claude (not the Gemini API) do the sorting and writing. No review option was chosen, so AI-written questions are published after automatic checks and flagged for human review (same approach as ADR-014).
- **Decision:**
  - **Sources, in order of preference per chapter:**
    1. *Licensed* — the owner's licensed exam bank (JEE Main/Advanced, NEET, CBSE board), re-filed under NCERT chapter codes by `scripts/question_pack/classify_licensed.py` (trusted labels + keyword evidence; ambiguous items dropped). Broken items are dropped: lost superscripts/fractions, missing formulas, figure- or table-dependent questions, passage questions. Garbled maths italic letters from the source export are repaired. Never marked as verified PYQs (`is_pyq=false`, `verification_status='unverified'`).
    2. *Written* — questions written by Claude (`scripts/question_pack/written/*.txt`), plus template questions whose facts come from fixed lists Claude wrote. `ai_generated=true`, `ai_metadata_jsonb.needs_human_review=true`, source type `ai_generated`.
    3. *Generated* — template questions whose answers are computed in code (`gen_*.py`; maths for all classes, physics/chemistry/science numericals). Source type `original`.
  - `build_pack.py` validates every record with the seeder's own rules, de-duplicates with the bank's canonical hash, and writes `src/modules/question_bank/seed_data/pack/{licensed,written,generated}.jsonl.gz`.
  - `python -m src.deploy` seeds the pack after the curriculum (`seed_question_pack`): idempotent by canonical hash, batched inserts, authored by a suspended non-login system account (`question-pack@system.go4guru.invalid`). Uses public contracts of the content, curriculum and identity modules. `verify_password` now treats malformed hashes as a non-match instead of raising.
- **Consequences:** First batch: 18,868 questions; every Maths chapter (Classes 6–12) and every Physics and Chemistry chapter (Classes 11–12) has 100+. Remaining: Biology (Classes 11–12), Science (Classes 6–10) and Social Science (Classes 6–10), to be written in later batches. A local seed of the full pack takes about 6 s; re-running adds nothing.


## ADR-024: Question pack quality gate — licensed Maths/Physics/Chemistry excluded, AI content verified

- **Date:** 2026-12-05
- **Status:** Accepted
- **Context:** The owner asked that every pack question be correct, unique and authentic. An audit showed that the licensed export had damaged many formula-heavy items: superscripts, fractions, vectors and units were lost. This could not be repaired reliably item by item. Some licensed items were also filed under the wrong chapter, and some solutions contained exam debris and source links.
- **Decision:**
  - `licensed_gate.py` runs on every licensed record before the build. It repairs safe notation (°C, powers of ten). It drops items with lost symbols, missing figures or content, exam debris, or case-study options. It blanks solutions that are short, link to outside sites or name an exam. It applies hand-reviewed chapter decisions from `licensed_chapter_overrides.json`: 143 items, of which 59 were moved, 76 kept and 8 dropped. It drops items whose chapter is unclear.
  - Licensed Maths, Physics and Chemistry items (3,567) are excluded. Those chapters are refilled with computed templates (`gen_chem_phys.py` and the maths generators), whose answers are calculated in code. The ion, oxidation-number, molecular-orbital, periodic-table and complex tables were printed and checked by hand.
  - Template output passes through `tidy()`: plain numbers instead of scientific `e` notation, no `+ −` or coefficient-1/0 terms, correct ordinals and singulars. A record whose options collapse into duplicates is skipped.
  - Fact lists skip "giveaway" facts, where the clue already contains the answer's distinctive words (131 skipped). Replacement facts are in `written/verify_topups.facts`.
  - The 752 templates and the high-risk written facts (every fact with a number, date or superlative) were checked by hand. Wrong or textbook-only claims were corrected or reworded. Examples: the first Peshwa, the builder of Hauz Khas, Madhapur as "the largest solar plant", India's rank in cotton, and the year of James Watt's patent.
  - Duplicates are removed by canonical hash of the stem. The final pack has 0 repeated stems.
- **Consequences:** The pack has 32,691 questions: 3,143 licensed (Biology and Science only), 15,248 computed and 14,300 Claude-written. All 315 chapters still have 100 or more. The checks above reduce errors but do not prove every item correct, so AI-written items stay flagged `needs_human_review` and licensed items stay `unverified` until a subject expert has reviewed them.

## ADR-025: Chapter-level concepts so My Progress works on pack questions

- **Date:** 2026-12-05
- **Status:** Accepted
- **Context:** The owner reported that the My Progress pages did not work. A local end-to-end probe (register, practise, then call each endpoint) found these problems:
  - The curriculum seed created chapters but no topics or concepts, and no pack question had a `concept_id`. Concept mastery skips attempts without a concept, so "Tracked Concepts" stayed at 0 for every student. Recommendations and study plans were generic for the same reason.
  - Mastery was only recomputed when the student pressed "Recompute Mastery".
  - Missed-question cards were only created after pressing "Sync". Their backs said "Option B" without the option text, and their fronts did not list the options.
  - The analytics feed printed raw event JSON.
  - Bookmarks showed only a question UUID.
- **Decision:**
  - **Curriculum seed.** It creates one chapter-level topic and one concept per chapter. The concept code is the chapter code and the title is the chapter title. It is idempotent: the unique `(curriculum_version_id, code)` constraint holds, and concepts that already exist are skipped. Finer concepts and prerequisites are still for content authors to add. None are invented here.
  - **Pack seed.** New questions are filed under their chapter's topic and concept. `link_chapter_concepts` backfills question versions whose `concept_id` is null, so existing production databases are fixed on the next deploy. It only touches rows with a null concept and is safe to re-run.
  - **Recommendations.** They link to `/practice?conceptId=…`, so practice opens on the weak chapter.
  - **Notifications.** The weak-concept alert is sent only when a concept first becomes weak, because the adaptive page now recomputes on every visit.
  - **Missed-question cards.**
    - The card front lists the options, and the back names the correct option with its text.
    - Whole-number answers are shown without ".0".
    - The revision page syncs missed questions when it opens.
  - **Analytics events.** Each event carries `concept_title` and `subject_name` (new curriculum contract `get_concept_labels`). The page describes each event in plain words.
  - **Bookmarks.** Each bookmark returns the current question wording, difficulty, chapter and concept (new question-bank contract `get_question_previews`). The notes page shows the question and a "Practise this chapter" link.
- **Consequences:**
  - Mastery is tracked per chapter until finer concepts are authored.
  - Cards created before this change keep their old text.
  - The API response shapes only gain optional fields, so existing clients are unaffected.

## ADR-026: Original home page, removing similarity to mentori.me

- **Date:** 2026-12-06
- **Status:** Accepted
- **Context:** The owner asked for every page to be compared with mentori.me (Qubiverse Learning Solutions) to avoid copyright problems. All 14 public mentori.me pages were extracted and searched for in the whole go4guru frontend, API and docs.
  - **What was clean:**
    - None of mentori's images, screenshots, logos, legal text, FAQ or pricing tables were found.
    - The app pages had no matches.
    - go4guru has no features, pricing, FAQ, "Why EQ" or legal pages of its own.
  - **The problem:** the home page followed mentori's home page section by section, in the same order, mostly as close paraphrase. Examples:
    - the hero headline pattern ("Learn anything. *Understand* it for real." → "Learn deeply. *Master* it for real.");
    - the menu order;
    - the two learning-path cards with matching bullets;
    - the scrolling topic list;
    - the four adaptive cards;
    - the same photosynthesis oxygen/CO₂ check-in demo, including its mistake-book line;
    - "A whole classroom, not a chat box" → "A complete classroom, not just a chat box", with five matching tabs;
    - "Ask it, see it, try it, keep it" → "Ask it, see it, practice it, retain it";
    - the parent, exam-prep, pricing and closing sections;
    - plan tiers priced ₹100 below mentori's at each level.
- **Decision:**
  - **New home page.** The structure, wording and demo are new and based on go4guru's own facts:
    - real coverage numbers (315 chapters, 32,691 questions, chapters by subject);
    - a working sample question from the go4guru pack;
    - six study tools;
    - the five-step mastery flow as actually implemented;
    - five exam tracks;
    - separate parent, teacher and school portals;
    - GO4GURU Inc. educational tours.
  - **Style.** The serif italic headline style is no longer used on this page.
  - **Removed:** the check-in widget and the product showcase (`product-showcase.tsx`, `AdaptiveCheckinWidget`).
  - **Free-plan claim.** "includes a 30-minute live whiteboard lesson" was dropped. It mirrored mentori's wording and is no longer true, because Live Classroom was removed.
  - **Prices.** Plan prices are unchanged: they are a business decision for the owner.
  - **Rule.** Future marketing copy must not copy or closely paraphrase a competitor's copy, section order or demos (comment in `landing-data.ts`).
- **Consequences:**
  - The home page no longer tracks mentori's.
  - This is a technical comparison, not legal advice. Ideas and features (whiteboard tutoring, spaced revision, parent reports) are common to the category and are not themselves protected.
  - Before launch, the owner should consider changing the prices, which sit ₹100 under mentori's at every tier, and should get a lawyer's review.

## ADR-027: Login required by default for pages and web API routes

- **Date:** 2026-12-06
- **Status:** Accepted
- **Context:** The owner reported that "Search the bank" opened the PYQ section without signing in. A live check against production with no cookies found:
  - **Question bank:** `GET /api/pyq` returned PYQ question data to anyone. `/api/pyq/[id]` and the figure proxy had no session check either, and figures were cached publicly at the CDN.
  - **Paid AI routes:** `/api/whiteboard/{generate-lesson, resolve-doubt, simli-token, synthesize-speech, transcribe-audio}` had no session check. These call paid providers (LLM, ElevenLabs, Simli), so anyone could spend the platform's AI budget.
  - **Avatar upload:** `/api/whiteboard/save-avatar` let anyone overwrite the tutor portrait files shown to every user.
  - **Pages:** `/pyq`, `/curriculum`, `/whiteboard` and `/languages` were not on the middleware's protected list.
  - **FastAPI was mostly fine.** Every endpoint requires login except auth, health, meta, curriculum reference data (boards, grades, subjects, tree), language capability, glossary and UI-bundle reads, and the bilingual formatting preview, which makes no AI calls. The classroom websocket checks its token itself.
- **Decision:**
  - **Pages.** The middleware now runs on every page and blocks by default. Only `/`, `/login`, `/register`, `/signin`, `/signup`, `/forgot-password`, `/reset-password`, `/verify-email` and `/auth/*` are public. Signed-out visitors are redirected to `/login?next=…` and return to that page after signing in. New pages are protected automatically.
  - **Web API routes.** Data and paid-AI routes call `requireSession` (`src/lib/require-session.ts`). It checks the Better Auth session on the server, returns `401` with `Cache-Control: no-store`, and fails closed if the session store errors.
  - **Caching.** PYQ routes are `force-dynamic`, and figures are cached only privately in the browser.
  - **Avatar upload.** `save-avatar` returns `404` in production. Elsewhere it requires a session, and the browser no longer calls it in production builds.
  - **Error details.** PYQ error responses no longer include internal error messages.
- **Consequences:**
  - The home page's links (question bank, practice, curriculum) now go to login first.
  - The middleware only checks that a session cookie exists. A forged cookie gets an empty page shell but no data, because every data route verifies the session on the server.
  - The FastAPI curriculum reference endpoints remain public: they expose only syllabus names, and the dashboard calls them without a token.
  - Tests: `tests/route-protection.test.ts` covers the public/protected page list, the redirect, a 401 from every guarded route, and fail-closed behaviour.
  - **Follow-up sweep:**
    - The admin page now has the same role gate as the teacher, mentor, parent and school pages, and loads nothing for other roles. The API already returned 403: the student role holds 20 own-learning permissions and no admin ones.
    - The live browser bundles contain no secret keys and no source maps.
    - The production API documentation (`/docs`, `/openapi.json`) is already disabled.

## ADR-028: Student pause and resume for whiteboard lessons

- **Date:** 2026-12-07
- **Status:** Accepted
- **Context:** The owner asked for a Pause button in the whiteboard classroom, so a student can stop a lecture and continue later, in the frontend and backend, with tests. Before this change:
  - the only way to stop was Doubt, which pauses for a question and opens the microphone;
  - lesson progress was never saved: `schedulePersist` existed but was never called;
  - "Resume previous lesson" asked the AI to generate the topic again from board 1.
- **Decision:**
  - **Frontend.**
    - **Pause / Resume button** in the controls (Space or K also works when not typing). Pausing:
      - pauses the ElevenLabs audio at its current position (or pauses browser speech);
      - freezes the board drawing where it is;
      - stops the session timer;
      - clears Simli's lip-sync buffer.
    - **Resuming:**
      - continues the same audio from the same word;
      - re-sends only the unplayed audio to Simli (`simliResumeChunkIndex`, 0.1875 s chunks);
      - if the browser dropped a paused speech utterance, restarts that board's narration.
    - **If the voice was still being prepared when the student paused,** it is held and played on Resume.
    - **Navigation while paused.** Doubt, Repeat, Skip or choosing another board leaves the paused state.
    - **Paused display.** The avatar shows "PAUSED". A "Lesson paused" card above the captions keeps the board visible.
  - **Backend.** New `POST /api/whiteboard/playback`:
    - requires a session, rejects cross-origin requests, and validates input;
    - follows rules in `src/lib/whiteboard-playback.ts`:
      - the server stamps `pausedAt` and counts pauses and total paused time;
      - the remaining time can never increase within a session;
      - the lesson is sanitized (invalid board actions are dropped) and stored with the session;
    - stores state in the existing `go4guru_whiteboard_state` table.
  - **Reload.** A lesson paused before a reload reopens at the same board and time, still paused, without generating it again.
  - **Late sign-in.** Lessons that start before sign-in is known (autostart links) are registered as soon as it is.
- **Consequences:**
  - **Behaviour.**
    - Pause state survives reloads and devices.
    - Notes are rebuilt from the boards reached when a saved lesson is reopened.
    - Saves made before this change have no stored lesson, so they still regenerate the topic.
  - **Tests.**
    - `whiteboard-playback.test.ts`: the playback rules.
    - `whiteboard-playback-route.test.ts`: the route.
    - `whiteboard-playback-store.test.ts`: the real SQLite store.
    - `whiteboard-pause-ui.test.tsx`: button, keyboard, frozen timer and board, navigation, and reopening a paused lesson.
    - `route-protection.test.ts`: 401 when not signed in.
  - **End-to-end check** in Chrome against a local production build:
    - pause → the timer stayed at 29:58;
    - resume → the timer continued;
    - pause → reload → the picker shows "⏸ Paused at Step 1" → Resume → "Lesson paused, Board 1 of 5" → Resume lesson;
    - the server recorded `pauseCount` 2, and a signed-out request returned 401.


## ADR-029: Student plans priced in credits

- **Date:** 2026-12-07
- **Status:** Accepted (catalogue and pricing page); credit ledger and metering not yet built
- **Context:**
  - The pricing page promised "8–12", "20–28" and "up to 50 hours of tutoring a month".
  - An uncached 30-minute avatar lesson costs about ₹44 in vendor fees: Gemini about ₹4, ElevenLabs narration about ₹23, Simli avatar about ₹17.
  - At that cost, 50 hours would be about ₹4,400 against ₹2,399 of net revenue on Exam Pro.
  - The owner approved a credit-based plan (cost model: "go4guru Student Credit System — Plan & Cost Model").
- **Decision:**
  - **Credit value.** One credit carries at most ₹0.30 of estimated vendor cost.
  - **Credit prices.**
    - Lesson step: 30 credits (150 per 5-step lesson).
    - Spoken doubt: 8. Step-by-step doubt: 3. Photo doubt: 4.
    - Chat message: 1. Practice set: 3. Mock test: 12.
  - **Plans.** Prices are unchanged.
    - Free: 200 credits at sign-up, then 50 a month.
    - Starter ₹1,199: 1,500 credits (10 lessons).
    - Scholar ₹1,899: 2,400 credits (16 lessons). Marked "Most popular".
    - Exam Pro ₹2,899: 3,600 credits (24 lessons).
  - **Top-ups.** 500 credits for ₹299 / $4, and 1,500 credits for ₹799 / $10.
  - **Rules.**
    - Plan credits do not roll over.
    - Top-ups last 90 days and are spent after plan credits.
    - Daily cap is 600 credits.
    - Credits are charged only when an action succeeds.
  - **Single source of truth.** The catalogue is `apps/api/src/modules/billing/student_plans.json`.
    - It is validated on load: no action may exceed the ceiling, lesson counts must follow from credits, and Free must cover one trial lesson.
    - It is served by the deliberately public `GET /api/v1/billing/student-plans`. That endpoint returns pricing only and never vendor cost estimates.
    - The web pricing data in `landing-data.ts` is tested against the JSON, so the two cannot drift.
- **Consequences:**
  - **Margins.** Paid plans keep about 55% of net revenue (after 18% GST and the 2.36% Razorpay fee) even if every credit is spent at the ceiling. On yearly billing they keep about 43–46%.
  - **Pricing page.** It now shows credits, lesson counts, top-ups and a credit price table instead of tutoring hours.
  - **Not built yet (next slice).**
    - The credit ledger table and migration.
    - Reserve/commit/release metering on the whiteboard and AI routes.
    - Monthly refill and expiry.
    - Razorpay checkout and webhooks.
    - Student, parent and admin views.
    - Until these exist, no credits are deducted and nothing is sold.
  - **Tests.** `tests/unit/test_student_plans.py`, `tests/api/test_student_plans_endpoint.py`, `apps/web/tests/landing-pricing.test.ts` and `apps/web/tests/landing-pricing-ui.test.tsx`.

## ADR-030: Student credit ledger, metering and Razorpay checkout

- **Date:** 2026-12-07
- **Status:** Accepted (owner asked for credits to be deducted, refilled monthly and sold through Razorpay).
- **Context:**
  - ADR-029 published credit prices, but nothing deducted credits.
  - Students could use every AI feature without limit.
- **Decision — ledger (API billing module, migration `0014_student_credits`):**
  - **Tables.** `credit_accounts` (one per student), `credit_lots` (granted blocks, each with its own expiry), `credit_transactions` (append-only grants and charges) and `payment_orders`.
  - **Locking.** Every grant or charge locks the student's account row with `SELECT … FOR UPDATE`, so concurrent requests cannot spend the same credits. A real-PostgreSQL test fires two charges for the last credits at once and checks that exactly one wins.
  - **Periods.** Periods are 30 days and roll over lazily on the next request, so no scheduler is needed. A paid period grants its plan's credits; otherwise the free 50. Plan and free-monthly credits expire with their period. Top-ups last 90 days. The 200 sign-up credits do not expire. Missed periods are not back-paid.
  - **Spend order.** Plan and free credits are spent first (soonest expiry first), top-ups last.
  - **Idempotency.** A charge is unique per (student, action, ref). Repeating a ref is free, up to 8 uses (replaying a lesson step).
  - **Daily cap.** 600 credits, counted from midnight IST.
  - **Who is metered.** Only students with no institution (`tenant_id` null) and no staff or parent role. Institutions pay per seat (existing tenant plans), and staff are never charged.
- **Decision — charging:**
  - **Pattern.** Check before the AI work (402 if unaffordable, 429 for the daily cap or repeat limit). Charge after it succeeds, so failed AI calls cost nothing.
  - **Post-success shortfall.** If the balance drops between check and charge, the post-success charge takes it to zero and records the shortfall rather than undoing delivered work.
  - **API features** (in-process, via `billing.public`):
    - tutor turn = chat message (1), or step-by-step doubt (3) when the reasoning model answered;
    - practice set and exam practice = 3;
    - mock = 12;
    - homework evaluation and each Re-check = photo doubt (4).
  - **Whiteboard (Next.js routes).** These call `POST /api/v1/billing/credits/check|charge` on `API_ORIGIN` with the student's own Better Auth session token (ADR-013 bridge), so they can only spend that student's credits. No shared secret is needed.
    - The client creates the lesson id before generation. `generate-lesson` pays step 0. `synthesize-speech` pays each step once under `lesson:<id>:<step>` and only accepts lesson narration (≤ 2,000 chars).
    - `resolve-doubt` charges a spoken doubt (8). `transcribe-audio` and `simli-token` check the balance only.
  - **Fail closed.** If the credit service is unreachable or `API_ORIGIN` is missing, these routes return 503. `CREDITS_METERING=off` (local development only) switches metering off explicitly.
  - **No free fallback.** A refused step stops the lesson with a "Get more credits" message instead of falling back to a free template lesson or browser voice.
- **Decision — payments (Razorpay Orders + Checkout):**
  - **Prepaid, not recurring.** Plans are prepaid for 1 month or 1 year, with no auto-renew. Recurring Subscriptions need dashboard plan setup and UPI AutoPay mandates and can come later.
  - **Server-priced orders.** `POST /checkout/orders` prices from the catalogue, never from the client, and creates the Razorpay order with the key secret on the server.
  - **Hosted Checkout.** The browser opens Razorpay's hosted Checkout, so card and UPI details never touch our servers.
  - **Verification.** `POST /checkout/verify` checks the HMAC of `order_id|payment_id` and that the order belongs to the caller. `POST /webhooks/razorpay` checks the HMAC of the raw body with the webhook secret, plus the paid amount.
  - **Fulfilment.** It is idempotent: the order row is locked and fulfilled once, whichever arrives first.
  - **Plan changes.** Buying the same running plan extends it. Buying a different plan starts it now and grants its credits.
  - **Currency.** Checkout is INR only (USD prices are display-only).
  - **Keys.** `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET` come from the API project's environment only. Without them, checkout returns `503 PAYMENTS_NOT_CONFIGURED` and the Credits page says payment is not available (no fake buttons).
- **Decision — UI:**
  - **Credits page** (`/credits`, in the My Progress menu): balance (plan vs top-up), plan and paid-until date, next refill, today's usage against the cap, plan and top-up purchase, recent activity, credit prices.
  - **Whiteboard picker:** shows the lesson cost, or the refusal with a link to the Credits page.
  - **Other features:** API refusals reach the existing error banners through the standard error envelope.
- **Consequences / limits:**
  - **Muted lessons.** A student who mutes the voice pays only step 1: later steps are charged when their narration is requested. Board content costs us nothing extra after generation.
  - **Monthly expiry.** Monthly plans end after 30 days unless bought again. A renewal reminder is not built.
  - **Refunds.** These are handled in the Razorpay dashboard. Credits are not clawed back automatically.
  - **Tests.**
    - API: `tests/integration/test_student_credits_pg.py` (14, real PostgreSQL), including concurrency, period roll, plans, top-ups, webhook replay, bad signatures, other users' orders, catalogue pricing, unmetered parents, missing keys, and API features refusing at zero.
    - Web: `credits-routes.test.ts` (12), `whiteboard-credits-ui.test.tsx` (3), `credits-page-ui.test.tsx` (5).
  - **Migration head.** The test pinning the latest migration moves to `0014_student_credits`.
- **Amendment (2026-12-07, full AI audit):**
  - **Audit.** Owner asked that every feature calling an AI be included in pricing and credits. Every call site of an LLM, OCR, TTS or STT provider was traced: the web whiteboard routes, `ai/orchestrator`, `homework` (`ocr`, `evaluator`, `multi_evaluator`, `service`) and `classroom` (`service`, voice provider, multilingual STT). The lesson planner, bilingual preview, quizzes, revision, study plans, analytics, teacher and mentor tools are deterministic and call no provider.
  - **Newly metered.**
    - **Homework page reading (OCR).** The first page read pays one photo doubt (4) for the submission. Later pages and the first marking are free under the same ref.
    - **Re-marking runs.** Each later marking run (Re-check, marking after an OCR correction, checking revised working) is another photo doubt, numbered by the evaluation count so double-submits are not double-charged.
    - **Classroom narration.** Each live-classroom segment's narration is a lesson step (30, once per segment).
    - **Classroom doubt.** A step-by-step doubt (3).
    - **`POST /voice/tts`.** A new priced action `read_aloud`, "Read-aloud audio (up to 1,000 characters)", at 26 credits (about ₹7.62 with Multilingual v2, ≤ ₹0.30 per credit). It is capped at 1,000 characters for students, and the same text again is free because it comes from the audio cache.
    - **`POST /voice/stt` with audio.** Requires credits (included in the spoken-doubt price). The browser-transcript path costs nothing.
  - **Free repeats.** `count_repeat=False` lets refs whose repeats cost nothing (cached audio, more pages of the same homework) repeat without reaching the replay limit.
  - **Tests.** A real-PostgreSQL test drains a student and checks that all 11 AI endpoints refuse with 402 `INSUFFICIENT_CREDITS`, plus tests for the read-aloud cap, free repeats and homework marking refs.
- **Amendment (2026-12-07, fixes found in the live check):**
  - **Practice starts only on a click.** Opening `/practice` used to start a 3-credit set by itself. Now only picking a chapter or pressing a start button does. A link with `?chapterId=` shows "Start practice set" instead of starting one.
  - **Empty sets are free.** Practice sets, exam practice and mocks with no questions are not charged.
  - **Credits page load order.** The page loads the summary before the history, so a first visit lists the welcome credits.
  - **Tutor replies saved as raw JSON** before the ADR-015 repair are now shown as their answer text with LaTeX intact (`display_markdown` when listing messages). The stored rows are not rewritten.
- **Amendment (2026-12-07, live balance everywhere):**
  - **Where the balance shows.** One shared live balance (`src/lib/credit-balance.ts`) feeds a credits chip in the top bar of every app page, in the whiteboard classroom toolbar, and in the dashboard header (desktop and mobile).
  - **Chip behaviour.** It links to `/credits`, turns amber below 30 (one lesson step) and red at 0, and shows the change (for example "-30") for 4 seconds. It is hidden for accounts that do not use credits.
  - **When it refreshes.** After every successful change request through the API client (tutor, practice, homework, mocks…), after each whiteboard lesson step, doubt or refusal, when the student returns to the tab, and every 60 seconds while the tab is visible. The Credits page follows the same balance.
  - **Source of truth.** The server's balance is always used; the browser never subtracts credits itself.

## ADR-031: Production domain teacher.nilaaai.com

- **Date:** 2026-12-07
- **Status:** Live (2026-12-07)
- **Context:** The owner asked to host the whole site (frontend, backend, database) at Teacher.NilaaAI.com. The domain is registered at dynonames, a GoDaddy reseller whose DNS runs on GoDaddy (secureserver.net). `nillaai.com` is parked by someone else at Loopia; `nilaaai.com` is live, so the subdomain is `teacher.nilaaai.com`.
- **Decision:**
  - **Hosting stays the same.** The web app (Vercel project `go4guru`), the API (Vercel project `go4guru-api`, reached same-origin through the `/api/v1` rewrite) and the database are unchanged. The database is reached only by the servers and needs no public domain.
  - **Domain on Vercel.** `teacher.nilaaai.com` is added to the `go4guru` project as a Production domain. DNS needs one record: `CNAME teacher → 28591c8ddfeee088.vercel-dns-017.com.` Vercel then issues the HTTPS certificate.
  - **Code.** Better Auth trusts `teacher.nilaaai.com` (allowed host and trusted origin). The API's default web origins include it.
  - **Switch-over order.** This order avoids breaking sign-in:
    1. DNS valid.
    2. Set `BETTER_AUTH_URL=https://teacher.nilaaai.com` on the web project.
    3. Add the Google OAuth redirect `https://teacher.nilaaai.com/api/auth/callback/google`.
    4. Redeploy.
    5. Make `go4guru.vercel.app` redirect (308) to the new domain.
- **Consequences:**
  - **Sessions.** Sessions are per domain, so students sign in once on the new domain.
  - **Razorpay webhook.** It should be registered against the API project's domain, which is unaffected.
  - **Vercel plan.** The Vercel team is on Hobby, which Vercel restricts to non-commercial use; paid launch needs Pro.
- **Done (2026-12-07):**
  - CNAME `teacher` added at dynonames; Vercel shows Valid Configuration with HTTPS.
  - `BETTER_AUTH_URL` (Production and Preview) set to `https://teacher.nilaaai.com` and redeployed.
  - Google OAuth client "Go4Guru Better Auth": origin `https://teacher.nilaaai.com` and redirect `https://teacher.nilaaai.com/api/auth/callback/google` added. Google's account chooser now opens with that redirect and no mismatch error.
  - `go4guru.vercel.app` now redirects (307, temporary so it can be undone) to `teacher.nilaaai.com`.
  - The API answers through `https://teacher.nilaaai.com/api/v1/...`.

## ADR-032: Home page topic strip and motion

- **Date:** 2026-12-08 · **Status:** Accepted
- **Context:** The home page felt static. The owner asked for an endless, two-row moving strip of topic pills.
- **Decision:**
  - Added `TopicMarquee` under the hero. It shows two rows of real NCERT topics (`TOPIC_ROWS` in landing-data) that slide in opposite directions, with faded edges, subject colour dots and faint formulas behind.
  - The animation is pure CSS: each row is rendered twice and the track moves by half its width. The second copy is `aria-hidden` and taken out of the tab order. Hover or focus pauses the strip.
  - Each pill links to `/whiteboard?topic=<topic>`. That only fills in the topic: no autostart, so no credits are used until the student presses Start.
  - Added a `Reveal` client component that fades sections up on scroll. It hides only content still below the screen after load, so nothing stays hidden without JavaScript. Also added hover lifts on tool, progress and audience cards.
  - `prefers-reduced-motion` turns all of this off: the pills wrap and stay still.
- **Alternatives rejected:** A JavaScript marquee library (adds weight, adds nothing), and copying another site's topics and wording (we use our own syllabus topics, colours and formulas).

## ADR-033: Self-host web fonts instead of fetching from Google at build time

- **Date:** 2026-12-08 · **Status:** Accepted
- **Context:** Two production builds failed in a row inside `next/font/google` with `TypeError: Cannot read properties of null (reading '1')`. Next 15.5's loader expects Google font file URLs to end in `.woff2`/`.woff`; Google's responses no longer match, so every Vercel build failed and the site was stuck on the previous deployment.
- **Decision:** Ship Fraunces (600/700, normal+italic), Plus Jakarta Sans (400–700) and IBM Plex Mono (400–600) Latin woff2 files in `apps/web/src/fonts/`, taken from the official Fontsource npm packages (SIL Open Font License 1.1; licence files included). Load them with `next/font/local` using the same CSS variables, so the look is unchanged. Total size is about 200 KB.
- **Consequences:** Builds no longer need network access to Google, and visitors make no requests to Google Fonts (a small privacy gain). Only the Latin subset is shipped, the same as before. Adding a weight now means adding a file.

## ADR-034: Rebrand the product from Go4Guru to Nilaa AI

- **Date:** 2026-12-08 · **Status:** Accepted
- **Context:** The owner asked for the supplied Nilaa AI logo to replace the old logo, and for "Go4Guru" to read "Nilaa AI" wherever users see it, with the name presented attractively. The site already runs at teacher.nilaaai.com (ADR-031).
- **Decision:**
  - Logo assets in `apps/web/public/brand/` are cut from the supplied picture: a wordmark (`nilaa-ai-logo.png`), a square "N" icon (`nilaa-ai-icon.png`, also `favicon.ico` and the app icon) and a link-preview banner.
  - `components/brand/brand.tsx` provides `BrandLogo`, `BrandMark` and `BrandName`. `BrandName` writes the name in Comfortaa 700 (bundled, OFL), with a sky-blue gradient, a cyan "AI" and the logo's swoosh. The hero now says "Meet Nilaa AI — your AI teacher."
  - Every user-facing "Go4Guru" is now "Nilaa AI": headers, sign-in and registration, dashboards, whiteboard, emails (subjects and display name), exported notes, page metadata, the AI's self-name in prompts, homework feedback, the disclaimer footer, the authenticator-app label and the OpenAPI title.
- **Kept on purpose:**
  - "GO4GURU Inc." where it names the legal company: the copyright line, "a product of GO4GURU Inc.", and the educational-tours section with its go4guru.com link.
  - Internal identifiers (package names, storage keys, event names, database names) and seeded content-source names, because renaming those would break stored data or sessions.
  - The sender address `no-reply@go4guru.com`, because no Nilaa AI mailbox has been set up yet. `EMAIL_FROM` overrides it.
- **Consequences:** Existing authenticator entries keep working; only new set-ups show "Nilaa AI".

## ADR-035: Logo sky blue replaces dark navy across the web app

- **Date:** 2026-12-08 · **Status:** Accepted
- **Context:** The owner asked for the very dark navy (#0B104A) on every page to become the light blue of the Nilaa AI logo's background.
- **Decision:**
  - Filled surfaces (buttons, active tabs, badges, borders, rings) now use the logo blue #1565E8, with the logo's deeper top blue #0A48CD on hover. This replaced the navy and the solid slate-900 buttons.
  - Text that was navy uses #0A48CD, which keeps about 7:1 contrast on white; white text on #1565E8 is about 5:1. Both meet WCAG AA.
  - The home page exam section now uses the logo's sky gradient (#0A48CD → #1565E8 → #1E90FF) with soft cloud glows, and lighter blue secondary text.
  - Shadows, the hero grid, whiteboard ink and the auth email button follow the same palette.
- **Kept dark on purpose:** the semi-transparent overlays behind dialogs and the AI teacher's video frame.

## ADR-036: New student plan prices in India (₹999 / ₹1,599 / ₹2,499)

- **Date:** 2026-12-08 · **Status:** Accepted (owner decision)
- **Context:** A competitor review showed the India prices (₹1,199 / ₹1,899 / ₹2,899) were high for the market. The owner set new monthly prices on the "Nilaa AI Teacher" plan sheet.
- **Decision:**
  - The INR prices are now:

    | Plan | Monthly | Yearly (per month) | Credits per month |
    |---|---|---|---|
    | Starter | ₹999 | ₹849 | 1,500 |
    | Scholar | ₹1,599 | ₹1,349 | 2,400 |
    | Exam Pro | ₹2,499 | ₹2,099 | 3,600 |

  - The owner gave no yearly prices. They were set about 15% below monthly. Yearly checkout charges 12 × the yearly price per month.
  - Unchanged: credits, the Free plan (200 at sign-up, then 50 a month), top-ups, credit prices and USD prices.
  - The prices live in `apps/api/src/modules/billing/student_plans.json`; checkout reads its amounts from there. The web copy is in `landing-data.ts`. No migration is needed: each payment order already stores the amount actually charged, so past orders are unaffected.
  - The minimum worst-case margins (every credit spent at the ₹0.30 ceiling) are lowered from 50% monthly / 40% yearly to 45% / 35%. The new plans come to 45.6–47.8% monthly and 35.5–37.8% yearly; for a typical student it is about 62% monthly and 55% yearly.
  - The plans section uses the owner's copy: "Your personal AI teacher, anytime, anywhere.", feature chips, and "NCERT · NEET · IIT-JEE · A Go4Guru initiative".
- **Risk:** Margins depend on the lesson cache. If cached lessons are not reused, real cost moves toward the worst case.

## ADR-037: Homepage intro video of the Nilaa AI teacher

- **Date:** 2026-12-09 · **Status:** Accepted
- **Context:** The owner asked to replace the homepage sample-question card with an English video of the AI teacher introducing herself, with a proper voice and lip-sync.
- **Decision:**
  - **Recorded once, not live.** A live avatar for every visitor would cost money on every view and would need sign-in.
  - **Recorder:** `/record-intro` is a signed-in page backed by `/api/admin/intro-video`. The route voices only the fixed `INTRO_SCRIPT` (ElevenLabs, "Nilaa AI" voice) and returns a Simli session token. Only platform/content admins, or emails listed in the `INTRO_RECORDER_EMAILS` server setting, may use it; anyone else gets 401/403.
  - **Lip-sync:** the page records Simli's returned video and audio tracks together, so voice and lips stay in step. Measured: the mouth leads the voice by about one frame (≈33 ms).
  - **Assets** live in `apps/web/public/brand/intro/`: the clip trimmed to 23.2 s, a 720×720 H.264 MP4 (1.2 MB) for Safari and iOS, a VP9 WebM (0.9 MB), a poster frame, and English WebVTT captions built from ElevenLabs word timings.
  - **`IntroVideo` component** replaces `PracticePreview` in the hero:
    - plays muted with on-screen captions;
    - "Tap for sound" restarts it with the voice;
    - the end screen offers topic buttons, "Start a free lesson" and "Watch again";
    - with reduce-motion on, it waits for a tap instead of autoplaying.
  - **Middleware** now exempts the public `brand/` folder. Before this, video and caption files were redirected to sign-in.
- **Kept:** `practice-preview.tsx` stays in the code base, unused on the homepage.
- **Follow-up:** remove `INTRO_RECORDER_EMAILS` from Vercel (both projects) when no more recordings are planned.

## ADR-038: English-only platform; Simli kept for the avatar

- **Date:** 2026-12-13 · **Status:** Accepted (owner decision)
- **Context:** The owner asked to (a) replace Simli with "Nuance" for the avatar, voice sync and lip sync, and (b) make Nilaa AI English-only, removing Hindi and Tamil from the frontend, backend and database.
- **Avatar provider: no change.** The only matching product is Nuance Labs' Nuplex beta API (Nov 2026). Its own published terms rule it out:
  - adults (18+) only, with anything involving under-18s, including education, excluded;
  - regions limited to the US, EU, UK and Canada (not India);
  - no custom face or voice, a visible watermark on API video, its own LLM, and no documented way to drive lip-sync from our lesson audio.
  - Simli (lip-sync from our ElevenLabs audio) stays. Revisit if Nuance opens the API to education and minors in India.
- **English only, everywhere:**
  - **Backend:**
    - `core/languages.py` adds `EnglishLanguageCode`, which every request schema that takes a language uses (AI sessions/turns/mode, knowledge ingest, lesson generation, classroom sessions and controls, TTS, homework staging). The profile update has the same validator. Other languages get 422.
    - The language registry (`multilingual_logic.py`) holds only English: seeds, UI strings, bilingual framing and script ranges.
    - `MultilingualService` refuses any other language with `422 LANGUAGE_NOT_SUPPORTED` for preferences, capability patches, UI bundles, glossary, translations, evaluations, bilingual preview and STT. Capability listings return English only. The tutor's `supported_languages` is `["en"]`.
  - **Database:** migration `0015_english_only` (data only):
    - every profile's six language preferences are set to `en`;
    - every non-English `language_capabilities` row is disabled (all support flags false, status `disabled`).
    - Rows are kept because glossary, translation and evaluation tables reference them. Downgrade is a no-op: users' earlier choices cannot be restored.
  - **Website:**
    - Removed: the language pickers (whiteboard launch card, whiteboard toolbar, tutor page), onboarding's language step (onboarding now has 6 steps; step 6 saves), the `/languages` lab page and its components, and all links to it.
    - Lessons, doubts, voice and speech-to-text are English only. ElevenLabs Scribe is called once with `language_code=en` instead of auto-detect plus three forced retries. Hindi and Tamil prompts, script checks and canned text are gone.
    - Hindi is no longer offered as a school subject (added to `RETIRED_SUBJECTS`, so it is also removed from saved profiles).
    - Old saved whiteboard preferences load as English.
- **Kept:** non-Latin names are still accepted for people (e.g. a guardian's name in Devanagari); only the teaching language changed.
- **Impact on AGENTS.md §14 (multilingual architecture):** the six-preference model and the capability registry remain in code, restricted to English. Re-adding a language means re-enabling its registry row, adding it to `SUPPORTED_LANGUAGE_CODES` and the web types, and restoring prompts.

## ADR-039: SAT/ACT official-practice index and original SAT/ACT-style practice

- **Date:** 2026-12-17 · **Status:** Accepted (owner approved the scope)
- **Context:** The owner supplied two spreadsheets (SAT: 4,497 rows; ACT: 459 rows) with full question text, options, answers and explanations, and asked to load them into the PYQ bank.
- **Why the question text is not loaded:**
  - College Board states that SAT materials are not available for commercial licence.
  - ACT practice booklets forbid reproduction without written permission, and the ACT rows point at a secured act.org folder.
  - AGENTS.md §11 (no unverified PYQs) and §13 (content rights) apply: these are official practice questions, not previous-year papers, and no licence exists.
- **Decision 1: official-practice index (metadata only).**
  - Table `official_practice_items` (migration `0016_official_practice_index`), seeded from `question_bank/seed_data/official_practice_index.json`, with 4,556 rows:
    - SAT: 4,097 rows from the SAT Suite Question Bank, with College Board's 8-character question ID.
    - ACT 2025–26 practice test: 155 rows.
    - ACT booklets on ERIC (2007, ED499163; 1996, ED411285): 304 rows.
  - Each row keeps only exam, section, domain, skill, difficulty, format, year, the publisher's reference and the official link.
  - 400 SAT rows taken from a third-party Hugging Face copy (AGIEval) were dropped.
  - No question text, options, answers or explanations are stored. A test enforces this.
  - API: `GET /api/v1/official-practice/summary` and `/items` (signed-in only).
  - Website: `/pyq/sat-act` → "Official practice index", with filters, counts and an "Open on official site" link for each item. It is labelled "Official practice", never PYQ.
- **Decision 2: Nilaa AI original SAT/ACT-style practice.**
  - `scripts/exam_style/generate.py` builds 345 maths questions from 12 templates: linear equations, systems, linear functions, quadratics, vertex form, exponential change, percentages, rates and ratios, centre statistics, two-way-table probability, right triangles and circles.
  - Each template is used at three difficulties. SAT questions have 4 options plus some student-produced responses; ACT questions have 5 options.
  - Answers are computed, not written. `tests/unit/test_exam_style_questions.py` re-derives every answer from the stored parameters with separate formulas and checks that exactly one option matches.
  - Table `exam_style_questions` (same migration) has a check constraint that `is_pyq = false`. It is seeded at deploy by `seed_exam_style_questions` (idempotent by `code`). Source is `nilaa_original_generated`, owned by Nilaa AI.
  - API: `GET /api/v1/exam-style-practice/summary`, `GET /questions` (no answers in the response) and `POST /questions/{code}/check` (returns the answer and explanation only after the student answers; student-produced responses accept a fraction or decimal within 0.001).
  - Website: `/pyq/sat-act` → "Nilaa AI original practice", labelled "Original practice … not previous-year papers".
- **Not done:** original Reading & Writing / English / Reading / Science items. These need written passages and a human review step (ADR-014 precedent) and are left for a later batch.

## ADR-040: SAT and ACT as learning tracks in the whiteboard classroom, AI Tutor and Homework AI

- **Date:** 2026-12-17 · **Status:** Accepted (owner request)
- **Context:** The owner asked that a student preparing for the SAT or ACT can type a topic and start learning, in the whiteboard classroom, the AI Tutor and Homework AI.
- **Sections used:** the digital SAT has Reading and Writing plus Math, with a calculator allowed on all of Math. The ACT has English, Mathematics and Reading, with Science optional since 2025. Prompts name sections only, never question counts or timings, which change.
- **Whiteboard classroom:**
  - A new "SAT/ACT" row offers SAT and ACT chips (difficulty `college_admission_sat` / `college_admission_act`).
  - The subject list becomes the test's sections: SAT has Mathematics and Reading and Writing; ACT has Mathematics, English, Reading and Science.
  - Starter topics and the placeholder switch to SAT/ACT topics.
  - On a SAT/ACT track the chosen section is kept rather than re-guessed from topic keywords (e.g. "history passages" stays Reading and Writing).
  - The lesson prompt switches audience, uses American spelling, adds test strategy (wording, elimination, traps), requires original examples only, and runs the independent examiner pass (`rigorous`).
  - `/whiteboard?track=SAT&subject=…&topic=…` opens or starts on that track.
- **AI Tutor:**
  - `POST /api/v1/ai/sessions` accepts `exam_track` (`SAT|ACT`) and an optional `exam_section` checked against that test's sections (422 otherwise).
  - These are stored in the session's existing `curriculum_context_jsonb`, so no migration is needed.
  - The pedagogical plan replaces the CBSE/JEE framing with SAT/ACT framing, and the prompt starts with "Test Preparation: …".
  - The tutor page adds "Preparing For" and a section picker, and the session header shows the test.
- **Homework AI:**
  - Uploads (multipart and staged) accept `exam_track`. It is stored in `homework_submissions.metadata_jsonb` (no migration) and returned on submission detail and summary.
  - Both markers (multi-question and single-question) add SAT/ACT framing in place of "CBSE/NCERT level".
  - The subject list is unchanged. The uploader narrows it per test: SAT has auto, mathematics and english; ACT also has physics and chemistry for Science passages. Biology is not a homework subject, so ACT Science biology passages use auto-detect.
- **Not done:** RAG grounding for SAT/ACT. The tutor still retrieves only published NCERT chunks, so SAT/ACT answers rely on the model without citations, and the deterministic maths verifier still runs.
- **Follow-up (2026-12-17):** the AI Tutor's language rule still asked for "bilingual STEM English terms in parentheses", and live answers added Hindi glosses such as "Acceleration (त्वरण)". The rule now says English only and forbids any other language or script, even in parentheses (`pedagogy.build_specialized_prompts`, covered by a unit test).

## ADR-041: EduConnect welcome video recorded with the Nilaa AI teacher

- **Date:** 2026-12-26 · **Status:** Accepted (owner request)
- **Decision:** The ADR-037 recorder (`/record-intro`, `POST /api/admin/intro-video`) now holds a small fixed list of scripts: the homepage introduction and the EduConnect welcome. The page offers a script picker. The route takes `scriptId`, defaults to the introduction, returns 400 for unknown ids, and never voices free text.
- **Pronunciation:** spoken text differs from the caption text only where needed: "Go4Guru" is voiced as "Go for Guru" and "MyTuty" as "My Tuty".
- **Simli session limits:** raised to 900 s for the session and 180 s idle, for the roughly 80-second script.
- **Access:** unchanged — admins, or emails in `INTRO_RECORDER_EMAILS` (go4guru project).

## ADR-042: Public policy pages for payments (Razorpay website review)

- **Date:** 2026-12-31 · **Status:** Accepted (owner supplied the entity, email and refund rule)
- **Context:** Live Razorpay payments failed with "Business – Website Mismatch": teacher.nilaaai.com was not a registered website on the merchant account. Razorpay's website review expects Contact, Cancellation & Refunds, Terms and Privacy pages, and the site had none.
- **Decision:** Four public pages — `/contact`, `/refund-policy`, `/terms` and `/privacy` — added to `PUBLIC_ROUTE_PATHS`.
  - Operator: GO4GURU Inc. (USA). Support: go4guru.notes@gmail.com.
  - Refund rule (owner): no refunds once credits are bought.
  - Payment-error cases are still refunded or credited: charged with no credits delivered, or charged twice. These are needed for Razorpay and for consumer law.
  - The privacy page names the processors actually used: Gemini, ElevenLabs, Simli, Razorpay, Vercel and Resend.
- **Links:** landing footer ("Policies" column), app footer, and the credits page note above plans.
- **Not legal advice:** the owner should have the texts reviewed by counsel (AGENTS.md §8). The Contact page lists the India office address (Aruppukottai, Tamil Nadu) and phone supplied by the owner.
