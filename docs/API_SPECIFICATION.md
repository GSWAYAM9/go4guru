# API Specification (`docs/API_SPECIFICATION.md`)

**Base URL:** `/api/v1` (REST) | `/ws/v1` (WebSockets)  
**Documentation:** Auto-generated OpenAPI 3.1 (`/api/v1/openapi.json`, disabled or auth-gated in production if desired)  
**Format:** JSON (`application/json`, `multipart/form-data` only for controlled pre-signed/upload handshakes, SSE/WS for streaming).

---

## 1. Global API Conventions

- **Versioning:** URI path prefix `/api/v1/...`. Breaking schema changes increment to `/api/v2/...`.
- **Standard Error Envelope:**
  ```json
  {
    "error": {
      "code": "ASSESSMENT_TIME_EXPIRED",
      "message": "The submission window for this assessment has closed.",
      "details": {},
      "request_id": "req_01J..."
    }
  }
  ```
- **Pagination:** Cursor-based (`cursor`, `limit <= 100`) for large feeds/question banks; explicit offset allowed on admin tables.
- **Idempotency:** Critical mutations (`POST /assessments/{attempt_id}/submit`, `POST /imports`, `POST /billing/webhooks/*`) require `Idempotency-Key` header or unique client key.
- **Rate Limiting:** Redis sliding-window limits per IP, per User, and per Tenant (stricter limits on `/auth/*`, `/ai/*`, `/voice/*`, `/homework/*`).
- **Authorization:** Every endpoint declares required permission + tenant/ownership resolver. Zero trust in client-supplied `user_id`, `role`, `score`, or `timer`.

---

## 2. API Domain Map

| Domain | Prefix | Key Endpoints | Primary Roles |
| :--- | :--- | :--- | :--- |
| **Health** | `/health` | `GET /health/live`, `GET /health/ready` | Public / Infra |
| **Auth** | `/api/v1/auth` | `POST /register`, `POST /login`, `POST /refresh`, `POST /logout`, `POST /mfa/setup`, `POST /mfa/verify`, `GET /sessions`, `DELETE /sessions/{id}` | All |
| **Users** | `/api/v1/users` | `GET /me`, `PATCH /me/profile`, `PATCH /me/languages`, `POST /me/deletion-request`, `GET /me/data-export` | All |
| **Parents & Consent** | `/api/v1/parents` | `POST /links/invite`, `POST /consents/{token}/verify`, `GET /children`, `GET /children/{id}/summary`, `PATCH /children/{id}/privacy`, `POST /consents/{id}/withdraw` | Parent, Student |
| **Curriculum** | `/api/v1/curriculum` | `GET /boards`, `GET /versions`, `GET /tree`, `GET /chapters/{id}`, `GET /concepts/{id}`, `POST/PATCH /admin/*` | All (read), Content Admin (write) |
| **Content CMS** | `/api/v1/content` | `GET /items`, `GET /items/{id}`, `POST /items`, `POST /items/{id}/versions`, `POST /versions/{id}/submit-review`, `POST /versions/{id}/review`, `POST /items/{id}/publish` | Student (published), Content Admin, Reviewer |
| **Question Bank** | `/api/v1/questions` | `GET /` (search/filter), `GET /{id}` (redacted keys for students), `POST /`, `PATCH /{id}`, `POST /{id}/verify-pyq`, `POST /{id}/review` | Content Admin, Reviewer, Teacher |
| **Excel Imports** | `/api/v1/imports` | `POST /upload`, `GET /{batch_id}`, `POST /{batch_id}/mapping`, `POST /{batch_id}/validate`, `GET /{batch_id}/preview`, `POST /{batch_id}/commit`, `POST /{batch_id}/rollback`, `GET /{batch_id}/report` | Content Admin, Reviewer |
| **Practice & Notes** | `/api/v1/practice` | `POST /sessions`, `POST /attempts`, `POST /attempts/{id}/hint`, `GET /notes`, `POST/PATCH/DELETE /notes/{id}`, `POST/DELETE /bookmarks/{question_id}` | Student |
| **Quizzes** | `/api/v1/quizzes` | `POST /generate`, `GET /{id}`, `POST /{id}/start`, `GET /daily` | Student, Teacher |
| **Assessments** | `/api/v1/assessments` | `GET /tests`, `POST /tests/{id}/attempts`, `GET /attempts/{id}/state`, `PUT /attempts/{id}/answers` (autosave), `POST /attempts/{id}/submit`, `GET /attempts/{id}/result`, `POST /teacher/tests` | Student, Teacher, School Admin |
| **Exam Tracks** | `/api/v1/exams` | `GET /{track}/patterns` (`cbse\|jee-main\|jee-advanced\|neet`), `GET /{track}/pyqs`, `GET /{track}/mock-tests` | Student |
| **AI Tutor** | `/api/v1/ai` | `POST /sessions`, `GET /sessions`, `GET /sessions/{id}/messages`, `POST /sessions/{id}/turns` (streaming SSE/JSON), `POST /sessions/{id}/mode` | Student (own only; Parent blocked) |
| **AI Quality Evals** | `/api/v1/ai-evals` | `POST /runs`, `GET /runs/{id}`, `GET /review-queue`, `POST /review-queue/{id}/decision` | Academic Reviewer, Platform Admin |
| **AI Classroom** | `/api/v1/classroom` & `WS /ws/v1/classroom/{id}` | `POST /lessons/generate`, `POST /sessions`, `GET /sessions/{id}`, `POST /sessions/{id}/control` (`pause\|resume\|seek\|language\|speed`), `POST /sessions/{id}/doubt`, `POST /sessions/{id}/checkpoint` | Student |
| **Whiteboard** | `/api/v1/whiteboard` | `GET /sessions/{id}/events`, `POST /sessions/{id}/events`, `GET /sessions/{id}/snapshots/latest`, `POST /sessions/{id}/export` | Student, Teacher |
| **Voice & Languages** | `/api/v1/voice`, `/api/v1/languages` | `GET /languages/capabilities`, `GET /voice/voices`, `POST /voice/tts`, `POST /voice/stt` | All |
| **Adaptive & Revision** | `/api/v1/learning`, `/api/v1/revision` | `GET /mastery`, `GET /weak-concepts`, `GET /recommendations`, `GET /flashcards/due`, `POST /flashcards/{id}/review`, `GET/POST /study-plans` | Student, Mentor, Teacher |
| **Homework AI** | `/api/v1/homework` | `POST /submissions/presign`, `POST /submissions/{id}/finalize`, `GET /submissions/{id}`, `POST /submissions/{id}/unlock-hint`, `POST /submissions/{id}/retry` | Student, Teacher |
| **Teacher** | `/api/v1/teachers` | `GET /classes`, `POST /assignments`, `GET /assignments/{id}/submissions`, `POST /submissions/{id}/grade` (supports AI draft + override), `GET /classes/{id}/analytics`, `POST /reports/export` | Teacher |
| **Mentor** | `/api/v1/mentors` | `GET /mentees`, `POST /mentees/{id}/sessions`, `POST /mentees/{id}/goals`, `POST /mentees/{id}/tasks`, `GET /alerts` | Mentor |
| **Institutions** | `/api/v1/institutions` | `POST/GET /schools`, `POST/GET /branches`, `POST/GET /academic-years`, `POST/GET /classes`, `POST/GET /sections`, `POST /enrollments/bulk`, `GET /analytics` | School Admin, Platform Admin |
| **Analytics** | `/api/v1/analytics` | `GET /student/overview`, `GET /teacher/cohort`, `GET /institution/overview`, `GET /platform/learning-metrics` | Role-scoped |
| **Notifications** | `/api/v1/notifications` | `GET /`, `PATCH /{id}/read`, `PUT /preferences` | All |
| **Billing & Economics** | `/api/v1/billing`, `/api/v1/admin/economics` | `GET /plans`, `GET /student-plans` (public: student plan prices, credit allowances, top-ups and credit prices; never vendor costs — ADR-029), `GET /credits/me`, `GET /credits/history`, `POST /credits/check`, `POST /credits/charge` (own credits only), `POST /checkout/orders`, `POST /checkout/verify`, `POST /webhooks/razorpay` (HMAC-signed, no session) — ADR-030. Every AI endpoint (tutor turns, practice/exam launches, mocks, homework read/evaluate/retry/OCR re-mark, classroom narration and doubts, `/voice/tts`, `/voice/stt` with audio) checks credits first and returns `402 INSUFFICIENT_CREDITS` / `429` when refused, `GET /subscription`, `POST /checkout`, `POST /webhooks/{provider}`, `GET /invoices`, `GET /admin/economics/unit-costs` | Student/Parent/School Admin, Platform Admin |
| **Safety & Admin** | `/api/v1/safety`, `/api/v1/admin` | `POST /safety/report`, `GET /admin/moderation`, `GET /admin/audit-logs`, `GET/PUT /admin/feature-flags`, `GET /admin/health` | Student/All (report), Platform Admin |

### Web app routes (Next.js, same origin)

| Route | Method | Purpose | Auth |
|---|---|---|---|
| `/api/whiteboard/generate-lesson`, `/api/whiteboard/synthesize-speech`, `/api/whiteboard/resolve-doubt`, `/api/whiteboard/transcribe-audio`, `/api/whiteboard/simli-token` | `POST` | Credit-metered (ADR-030). `generate-lesson` needs `lessonSessionId` (`wb-…`) and pays step 0; `synthesize-speech` needs `lessonSessionId` + `stepIndex` (0–20), text ≤ 2,000 chars, and pays each step once (replays free up to 8 uses); `resolve-doubt` charges a spoken doubt (8); `transcribe-audio` and `simli-token` only check the balance. The route checks credits before calling the AI provider and charges only after success. Refusals: `402 INSUFFICIENT_CREDITS`, `429 DAILY_CAP_REACHED`/`REPEAT_LIMIT`, `503 CREDITS_UNAVAILABLE` (fails closed). | Signed-in user; own credits only |
| `/api/whiteboard/playback` | `POST` | Record a whiteboard lesson `start`, `progress`, `pause`, `resume` or `end` (ADR-028). Body: `{ action, sessionId, segmentIndex, segmentProgressMs, remainingSeconds, lesson? }` (`lesson` is required for `start`). The server stamps pause times, never lets `remainingSeconds` increase within a session, and stores the lesson so a reload resumes the same boards. Returns `200 { activeSession }`, `400` for an invalid body, `401` when not signed in, `403` for a cross-origin request, and `409` when the action does not match the saved session. | Signed-in user; own session only |

**Language policy (ADR-038):** Nilaa AI is English-only. Every request field that names a language (`language_code`, `voice_language`, `subtitle_language`, profile and `/api/v1/languages/preferences` fields, `/api/v1/voice/stt`, `/api/v1/languages/*` writes) accepts only `en`. Anything else returns `422` (`LANGUAGE_NOT_SUPPORTED` from the language service, or a validation error from schema checks). `GET /api/v1/languages/capabilities` and `GET /api/v1/voice/capabilities` list English only.

**SAT/ACT practice (ADR-039):** signed-in users only; 401 otherwise.

| Path | Method | Purpose |
| --- | --- | --- |
| `/api/v1/official-practice/summary` | `GET` | Counts by exam, section, domain, skill and difficulty, plus the publisher sources with links. Filters: `exam` (`SAT|ACT`), `section`, `domain`, `skill`, `difficulty` (`easy|medium|hard`). Each facet is narrowed by the other filters, not by itself. |
| `/api/v1/official-practice/items` | `GET` | Paged index items (`limit` 1–200, `offset`): exam, section, domain, skill, difficulty, format, year, `official_ref`, `source_label`, `official_url`. Never question text. |
| `/api/v1/exam-style-practice/summary` | `GET` | Counts for Nilaa AI original SAT/ACT-style questions (`exam`, `domain`, `skill`, `difficulty` filters), with `label` and `notice`. |
| `/api/v1/exam-style-practice/questions` | `GET` | Questions without answers (`limit` 1–20, `offset`): `code`, stem, options (4 for SAT, 5 for ACT, or `null` for a student-produced response), `label`, `is_pyq: false`. |
| `/api/v1/exam-style-practice/questions/{code}/check` | `POST` | Body `{ "answer": "B" }` or `{ "answer": "7/2" }`. Returns `correct`, `answer_key`, `answer_value` and `explanation`. Student-produced responses accept fractions or decimals within 0.001. 404 `QUESTION_NOT_FOUND`. |

**SAT/ACT tracks (ADR-040):** `POST /api/v1/ai/sessions` accepts `exam_track` (`SAT|ACT`, optional) and `exam_section` (optional; it needs `exam_track`). SAT sections are `Mathematics` and `Reading and Writing`; ACT sections are `Mathematics`, `English`, `Reading` and `Science`. Anything else returns 422. Both are returned in `curriculum_context`. `POST /api/v1/homework/submissions` (form field) and `POST /api/v1/homework/submissions/staged` (JSON) accept `exam_track` (`SAT|ACT`). Submission detail and summary return `exam_track`.
