# Implementation Status (`docs/IMPLEMENTATION_STATUS.md`)

**Last Updated:** 2026-12-02  
**Current Phase:** `Phase 11 (Production Readiness & Release Hardening)` (**AUDITED & PARTIALLY HARDENED — NOT READY FOR PRODUCTION**; full 34-domain audit report published in [docs/PHASE_11_PRODUCTION_READINESS_REPORT.md](PHASE_11_PRODUCTION_READINESS_REPORT.md), 8 in-scope security/hardening fixes applied & verified, and 6 Critical infrastructure/database/legal/scale blockers honestly documented as Open)

> **2026-12-02 — Backend hosting & real-database verification (ADR-013):** `apps/api` is prepared for deployment as a second Vercel project with a Better Auth session bridge. All PostgreSQL integration suites ran for the first time against a real PostgreSQL (16, local) and now pass: phases 1–10 plus the new bridge test (12/12 files); unit/API suite 91 passed, 13 skipped. Fixed in the process: Alembic version-column length, `exam_practice` quiz type (migration `0012`), parent/mentor contract field names, homework maths equation extraction and implicit multiplication (`2x`), unverifiable final answers no longer marked correct, and broken integration fixtures. Remaining: curriculum and question content is not yet seeded; homework file storage is ephemeral on Vercel.

> **2026-12-02 — Content and end-to-end verification (ADR-014):** Published NCERT curriculum skeleton (Class 11–12 PCMB, 106 chapters) and 277 exam-syllabus mappings are seeded on deploy; verified AI question generation (Content Studio + on-demand per chapter) and a Practice chapter picker were added. Exam mocks now respect the track syllabus and section subjects. Full stack verified locally (Next.js + FastAPI + PostgreSQL + Better Auth email sign-up): every learner page loaded with zero failing API calls, and practice grading, notes, flashcards, study plans, mastery recompute, quiz creation, JEE/NEET timed mocks, tutor (deterministic fallback without keys), classroom lesson, homework evaluation and teacher class creation all worked. Tests after final edit: API unit/API 109 passed, 14 skipped; PostgreSQL integration 13/13 files; web 79 passed. Open: homework object storage, exam-syllabus audit, a Class 10 CBSE board track.

> **2026-12-07 — Credits deducted, refilled and sold (ADR-030):**
> - **Ledger.** A per-student credit ledger (4 new tables, migration `0014`) deducts credits on whiteboard lesson steps, spoken doubts, tutor messages, practice sets, mock tests and homework checks.
>   - Credits are checked before the AI call and charged only after success.
>   - Out of credits returns 402. The daily limit (600) and repeat limit return 429.
> - **Refills.** Every 30 days, automatically on the next visit.
> - **Live balance.** A credits chip in every page header, the whiteboard toolbar and the dashboard updates by itself after each lesson step, doubt, tutor message, practice set, mock or homework check. In a local Chrome check it went 200 → 170 when a lesson started, with no reload. Web tests: 194 passed.
> - **Live check fixes.** Practice no longer starts a paid set on page open. Empty sets are free. The Credits page lists the welcome credits on a first visit. Old tutor replies stored as raw JSON display as text. After these fixes: web 188 passed; API unit 166 passed; PostgreSQL integration 37 passed / 1 skipped / 1 failed (the same known failure).
> - **Full audit.** Every endpoint that calls an AI, OCR or voice provider is now priced and charged: homework page reading, re-checks, OCR-correction re-marking and retries; live-classroom narration and doubts; read-aloud TTS (new 26-credit action, ≤ 1,000 characters); STT with audio. After the audit: API unit 163 passed; PostgreSQL integration 37 passed / 1 skipped / 1 failed (the same known shared-database failure); web 185 passed.
> - **Payments.** Razorpay Checkout sells prepaid plans (1 month or 1 year) and top-ups, verified by signature and webhook.
> - **Credits page.** New page at `/credits`.
> - **To go live**, set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET` on the API project and register the webhook. Until then, buying shows "not available yet".
> - **Tests after the final edit:**
>   - Web: 185 passed (36 files, 20 new tests).
>   - API unit + API: 159 passed.
>   - PostgreSQL integration: 34 passed, 1 skipped, 1 failed. The failure is `test_phase1_e2e_pg`, which fails the same way on the code before this change when the whole suite shares one database; it passes alone on a fresh database. 14 of the passing tests are new credit tests.
>   - `tsc` clean; import contracts kept.
> - **End-to-end check** in Chrome with the local API and PostgreSQL (Razorpay order API replaced by a local stand-in):
>   - sign-up gave 200 credits, and starting a lesson took 30 (170 left);
>   - a ₹299 top-up order was created, and its signed webhook sent twice added 500 once (670);
>   - after the credits were spent, starting a lesson showed the refusal with "Get more credits"

> **2026-12-07 — Student plans priced in credits (ADR-029):**
> - The pricing page shows credits and lesson counts instead of tutoring hours:
>   - Free: 200 credits at sign-up, then 50 a month.
>   - Starter: 1,500 credits, 10 lessons. Scholar: 2,400, 16 lessons. Exam Pro: 3,600, 24 lessons.
>   - Top-ups: 500 credits for ₹299, 1,500 for ₹799.
>   - It also shows what each action costs in credits, plus a new credits FAQ.
> - The backend catalogue (`billing/student_plans.json`) is validated on load and served publicly at `GET /api/v1/billing/student-plans`.
> - Not built yet: the credit ledger, metering on AI routes, refill/expiry, and Razorpay checkout. No credits are deducted yet.
> - Tests after the final edit: web 165 passed (33 files, 7 new tests); API unit + API 159 passed (10 new). `tsc` clean; no new lint findings in changed files.

> **2026-12-07 — Whiteboard pause and resume (ADR-028):**
> - The Pause/Resume button (and Space/K) freezes narration, the board, the avatar lip-sync and the timer, and continues from the same word.
> - The server records pause state via `POST /api/whiteboard/playback`, so a paused lesson reopens at the same board and time after a reload.
> - Tests:
>   - Web: 158 passed (31 files), 16 of them new across five test files. `tsc` clean. No new lint findings in the changed files.
>   - End-to-end in Chrome on a local production build: pause, resume, reload, then resume a saved paused lesson; a signed-out call got 401.

> **2026-12-06 — Login required by default (ADR-027, security fix):**
> - Production served PYQ data and paid AI whiteboard routes without a login, and `save-avatar` could overwrite shared portrait files.
> - Every page except the home and sign-in pages now redirects signed-out visitors to login.
> - Data and AI routes check the session on the server and fail closed. `save-avatar` is disabled in production, and PYQ figures are no longer cached publicly.
> - Tests:
>   - Web: 141 passed (27 files), including 14 new route-protection tests. `tsc` clean. ESLint clean for the changed files.
>   - Local production build: the signed-out checks give 307 to `/login?next=` for the protected pages, 401 on all 8 guarded API routes, and 404 for `save-avatar`.

> **2026-12-06 — Home page hero redesign:**
> - New headline "Master [subject] one chapter at a time, with every step checked." The subject cycles through the six subjects, has a fixed height (no layout shift) and stays still for reduced motion.
> - Added a fading grid backdrop with colour glows, a coverage badge and an animated tick.
> - The screen-reader heading text is static.
> - Tests: web 127 passed. `tsc` clean. The production build succeeds with Google Fonts stubbed.

> **2026-12-06 — Home page rewritten to remove similarity to mentori.me (ADR-026):**
> - The new home page has its own structure and copy, real coverage figures and a working sample question.
> - Templates now bracket negative numbers (e.g. 22 × (−5)); 16 questions were affected.
> - Tests after the final edit:
>   - Web: 127 passed. `tsc` clean. ESLint clean for the changed files (2 existing `<img>` warnings).
>   - API unit: 140 passed. Ruff clean for `scripts/`.
>   - Production build succeeds with Google Fonts stubbed locally.
> - Debt: the 16 corrected questions are already seeded in production. The seeder skips existing stems, so their old text stays there until they are updated.

> **2026-12-05 — My Progress pages made functional (ADR-025):**
> - Each chapter now has a chapter-level concept. Pack questions link to it, and existing databases are backfilled on deploy.
> - Adaptive mastery is recomputed whenever the page opens. Recommendations link straight to practice for that chapter.
> - Missed-question cards are created automatically and show the options and the correct option's text.
> - The analytics feed is in plain language and names the chapter. Bookmarks show the question text.
> - Tests after the final edit:
>   - API unit: 140 passed.
>   - New `test_my_progress_flow_pg.py` and the pack seed test: 4 passed.
>   - Full integration run on one shared database: 20 passed, 1 skipped, 1 failed. The failure is `test_phase1_e2e_pg`, which creates a "CBSE" board that an earlier test has already seeded. It also fails without this change, where the same run had 2 failures. It passes when run on its own.
>   - Web: 127 passed (26 files).
>   - `tsc` clean. ESLint and ruff clean for the changed files.
> - Debt: integration tests share one database without isolation, and `src/lib/*.test.ts` files are outside the Vitest include pattern, so they never run.

> **2026-12-05 — Question pack verification pass (ADR-024):**
> - The licensed quality gate drops broken items (76 with lost symbols, 19 exam debris, 11 missing content, 3 case-study, 10 with an unclear chapter, 4 by hand review) and excludes licensed Maths, Physics and Chemistry (3,567 items). Those chapters are refilled with computed Physics and Chemistry templates.
> - The 752 templates were hand-checked and fixed. Template output is tidied. 131 giveaway facts are skipped. High-risk written facts were corrected.
> - Pack: 32,691 questions (3,143 licensed, 15,248 computed, 14,300 Claude-written), with 315/315 chapters at 100 or more and 0 repeated stems.
> - Tests after the final edit:
>   - API unit: 140 passed.
>   - Pack seed integration: 2 passed.
>   - Fresh-DB seed: inserts 32,691 and skips all of them on re-run.
>   - Web: 123 passed.
>   - Ruff: clean for `scripts/`.
> - Debt: academic review of the AI-written items is still pending.

> **2026-12-05 — Chapter question pack complete (ADR-023):** Social Science Classes 6–9 finished. Every one of the 315 chapters (Classes 6–12) now has at least 100 auto-marked questions. Pack: 32,905 questions — 6,833 licensed (never labelled PYQ), 12,427 generated from computed templates, and 13,645 Claude-written (`ai_generated`, flagged `needs_human_review`). Social Science adds `written/sst06–09*.facts` plus computed templates in `gen_sst.py`: timelines with no year zero, longitude time, map scale, panchayat reservation, wages, elections, population, urbanisation, markets, barter and banking. Tests after final edit: API unit 140 passed; question-pack seed integration 2 passed; fresh-DB seed inserts 32,905 in about 11 s and skips all on re-run; web 123 passed; ruff clean for `scripts/`. Debt: the 13,645 AI-written items still need academic review before they are treated as verified.
>
> **2026-12-05 — Chapter question pack, batch 4 (ADR-023):** Social Science Class 10 completed, all 21 chapters. History, geography and civics come from Claude-written fact tables (`written/sst10a–d.facts`; dates and names checked against the NCERT text while writing). Economics adds computed templates (`gen_sst.py`: per capita income, IMR, BMI, GDP and sector shares, simple interest, import duty). `gen_facts.py` now rejects any group whose stem template would contain its own answer. Pack is now 26,957 questions; 257 of 315 chapters have 100+. Still to do: Social Science Classes 6–9 (58 chapters at 0). Tests after final edit: API unit 140 passed; question-pack seed integration 2 passed; fresh-DB seed re-run skips all 26,957; ruff clean for `scripts/`.
>
> **2026-12-05 — Chapter question pack, batch 3 (ADR-023):** Science Classes 6–10 completed. New `gen_sci10.py` and `gen_sci6_9.py` add computed templates: balanced equations atom-checked at import, ionic formulas, reactivity series, homologous series, Punnett squares, the 10 percent law, concentration, longitude time, mirrors, temperature scales and density. New `gen_facts.py` turns Claude-written fact tables (`written/sci06–10.facts`) into forward and reverse MCQs; these are labelled AI-written and flagged for review. Pack is now 24,734 questions (6,833 licensed, 11,201 generated, 6,700 written); 236 of 315 chapters have 100+, i.e. every Maths, Physics, Chemistry, Biology and Science chapter. Still to do: Social Science 6–10 (79 chapters at 0). Tests after final edit: API unit 140 passed; question-pack seed integration 2 passed; fresh-DB seed inserts 24,734 then skips 24,734; ruff clean for `scripts/`.
>
> **2026-12-05 — Chapter question pack, batch 2 (ADR-023):** Biology 11–12 completed: 920 more Claude-written MCQs (flagged for human review, never PYQ) in `scripts/question_pack/written/bio11{a,b,c}.txt` and `bio12{a,b}.txt`. Pack is now 19,788 questions (6,833 licensed, 10,705 generated, 2,250 written); 186 of 315 chapters have 100+, including every Biology chapter. Still to do: Science 6–10 (60 chapters short) and Social Science 6–10 (79 chapters at 0). Tests after final edit: API unit 140 passed; question-pack seed integration 2 passed; fresh-DB seed inserts 19,788 then skips 19,788 on re-run; ruff clean for `scripts/`.
>
> **2026-12-05 — Chapter question pack, batch 1 (ADR-023):** 18,868 auto-marked questions filed by NCERT chapter and seeded at deploy: 6,833 from the licensed exam bank (re-sorted by chapter, broken items dropped), 10,705 template questions with computed answers, 1,330 written by Claude (flagged for human review). 164 of 315 chapters now have 100+: all Maths (Classes 6–12) and all Physics and Chemistry (Classes 11–12). Still to do: Biology 11–12, Science 6–10, Social Science 6–10. Tests after final edit: API unit 140 passed; PostgreSQL integration (question pack seed, curriculum/practice chapters, phase 1, phase 2) passed individually; full pack seeds locally in ~6 s and is idempotent.

> **2026-12-05 — Delete quizzes:** Quizzes you created show a Delete button (asks to confirm). `DELETE /api/v1/quizzes/{id}` archives the quiz (status `ARCHIVED`, existing allowed value, no migration): it leaves the list and cannot be started again, while attempts and scores already taken are kept. Only the creator (or a platform admin) can delete; the action is audit-logged. `QuizOut` gains `is_mine` (expand-only). Tests after final edit: API unit 140 passed; PostgreSQL phase 2 quiz integration passed; web 123 passed.

> **2026-12-05 — Quiz builder by class and topic:** `/quizzes` now asks what the quiz covers: Class (defaults to the student's class) → Subject → Chapter (textbook order, with published question counts; empty chapters disabled) → Topic (with counts). The title fills itself in, the live count of available questions is shown, and Create is disabled when nothing is available. API: `POST /api/v1/quizzes/generate` accepts `grade_id`; `GET /api/v1/questions/chapters` adds `subject_id`, `grade_id`, `sequence_no`, `book_title` (expand-only); new `GET /api/v1/questions/topics?chapter_id=`. Where a chapter's questions carry no topic tags, the topic picker says so and the quiz covers the whole chapter. Tests after final edit: API unit 140 passed; PostgreSQL integration (curriculum/practice chapters, phase 2 quizzes) passed; web 122 passed.

> **2026-12-05 — AI tutor answers formatted:** Tutor answers now render Markdown (headings, nested lists, bold/italic, code, rules) with KaTeX math through a new safe `MarkdownMath` component instead of showing `###`/`**` markers. The tutor's output budget rose from 1,200 to 8,192 tokens (thinking models used up the old budget and cut answers mid-formula); an answer that still hits the limit drops its half-written formula and tells the student to ask "continue". Tests after final edit: API unit 140 passed; web 120 passed.

> **2026-12-31 — Policy pages for live payments (ADR-042):** public `/contact`, `/refund-policy` (no refunds once credits are bought; payment errors excepted), `/terms` and `/privacy` pages, linked from both footers and the credits page, so teacher.nilaaai.com can pass Razorpay's website review (live payments were failing with "Business – Website Mismatch"). Tests after final edit: web 232 passed (46 files), tsc clean, production build passes.

> **2026-12-17 — SAT and ACT learning tracks (ADR-040):** The whiteboard classroom has SAT and ACT chips with their sections, SAT/ACT starter topics and a typed-topic start (also via `/whiteboard?track=SAT&topic=…`). Lessons use SAT/ACT framing, American spelling and original examples, with the examiner pass. The AI Tutor takes `exam_track`/`exam_section` on new sessions, and Homework AI takes `exam_track` on uploads; both switch their prompts from CBSE to SAT/ACT framing. No migration: the data lives in existing JSONB columns. Tests after final edit: web 223 passed (+ `src/lib` node suites, where `landing-data.test.ts` has 1 failure that predates this change); API unit+api 522 passed; PG integration 45 passed, 1 skipped, plus the known shared-DB failure of `test_phase1_e2e_pg`; production build passes.

> **2026-12-17 — SAT/ACT practice (ADR-039):** `/pyq/sat-act` (linked from `/pyq`) adds two things. (1) An official-practice index of 4,556 SAT/ACT items: skill, difficulty and the publisher's link only, with no question text (the owner's spreadsheets could not be loaded verbatim for copyright reasons). (2) 345 original SAT/ACT-style maths questions generated by code, with answers independently re-verified by tests and an answer check after each attempt. Neither is labelled PYQ. Migration `0016_official_practice_index`. Tests after final edit: web 214 passed; API unit+api 509 passed; PG integration 43 passed, 1 skipped, plus the known shared-DB failure of `test_phase1_e2e_pg`; production build passes.

> **2026-12-13 — English-only platform (ADR-038):** Hindi, Tamil and all other non-English languages are removed from the website, the API (422 `LANGUAGE_NOT_SUPPORTED`) and the database (migration `0015_english_only`). The Languages lab page and onboarding language step are removed. Simli stays: the requested "Nuance" (Nuance Labs Nuplex) beta excludes minors and education and is not offered in India. Tests after final edit: web 209 passed (+ 3 src/lib node suites pass); API unit+api 162 passed; PG integration 37 passed, 1 skipped, plus the known shared-DB failure of `test_phase1_e2e_pg` (passes alone on a fresh DB); production build passes.

> **2026-12-09 — Homepage intro video (ADR-037):** The sample-question card is replaced by a 23 s recording of the Nilaa AI teacher (Simli lip-sync + ElevenLabs voice, measured sync within one frame). The video has captions, tap-for-sound and an end screen with topics. An admin/allowlist-only recorder is at /record-intro. Tests after final edit: web 211 passed; production build passes.

> **2026-12-08 — New India prices (ADR-036):** Starter ₹999 (yearly ₹849/mo), Scholar ₹1,599 (₹1,349), Exam Pro ₹2,499 (₹2,099). Credits, Free plan, top-ups and USD unchanged. The plans section uses the owner's plan-sheet copy. Tests after final edit: web 198 passed; API unit+api 166 passed; PG credits 17 passed; production build passes.

> **2026-12-08 — Logo blue palette (ADR-035):** Dark navy replaced sitewide by the logo sky blue (#1565E8 fills, #0A48CD text and hover) across 55 web files; exam section restyled as the logo sky. The styled name now includes a real space ("Nilaa AI"). Tests after final edit: web 198 passed; production build passes.

> **2026-12-08 — Rebrand to Nilaa AI (ADR-034):** New logo, icon and favicon from the supplied picture; styled "Nilaa AI" wordmark component; all user-facing "Go4Guru" text renamed in web and API. Legal "GO4GURU Inc." lines and internal identifiers kept. Tests after final edit: web 198 passed; API unit+api 166 passed; production build passes.

> **2026-12-08 — Fonts self-hosted (ADR-033):** Vercel builds were failing in `next/font/google` (Google font URLs no longer parse). Fonts now ship in `apps/web/src/fonts` via `next/font/local`; a production build passes without network access to Google.

> **2026-12-08 — Home page topic strip (ADR-032):** Endless two-row topic pill strip under the hero (opposite directions, faded edges, pause on hover, reduced-motion fallback). Each pill opens the whiteboard with that topic filled in, with no autostart and no credit use. Sections fade in on scroll, and cards lift on hover. Tests after final edit: web 197 passed; type-check clean.

> **2026-12-05 — Live Classroom removed (ADR-022); tutor timeout fix (ADR-022a):** Menu entry and landing links removed, `/classroom` redirects to `/whiteboard`, classroom page UI and its tests deleted; backend classroom API kept. AI tutor: per-call timeout 25 s → 45 s, and a timed-out Gemini model now falls through to the lite model. Tests after final edit: API unit 137 passed; web 118 passed; web type-check clean.

> **2026-12-05 — Computer Science removed:** No longer offered at sign-up for Classes 11–12, and dropped from saved profiles when they are read or saved, so it disappears from the dashboard subject tabs. Web tests: 119 passed.

> **2026-12-05 — Chapters in serial order by class and subject (ADR-021):**
> - The chapter explorer (`/curriculum`) opens at the student's own class and first subject from sign-up (or the `?class=&subject=` in the link), lists every NCERT chapter in book order (Part 1 before Part 2), has class and subject pickers, and folds each chapter's topics away until opened. It no longer lists every class's books alphabetically.
> - The API tree endpoint sorts books by class, subject and title instead of title alone.
> - The dashboard's chapter list, weekly goals, foundations and study queue now use the real textbook chapters of the student's class (Class 12 Physics shows its 14 chapters, numbered). Subjects with no published textbook (for example Computer Science, English) keep the guided chapter set. Quick check appears only on chapters with a reviewed question; Practice opens the chapter's real practice set.
> - Tests after final edit: API unit 135 passed; curriculum PostgreSQL integration (phase 1) passed; web 118 passed; web type-check clean.

> **2026-12-05 — Homework AI for large, multi-question homework (ADR-020):**
> - Uploads accept photos, PDF, Word (.docx) and .txt, up to 10 MB / 40 pages / 20 files per homework, sent in 3 MB chunks.
> - Each page is read separately (scripts are stripped from PDFs instead of rejecting them), and every question is marked with status, score, feedback, mistakes and a hint. Answers stay hidden until revealed.
> - Rule-based maths/science marking is used when the AI is unavailable; busy pages and unmarked questions can be resumed or re-checked.
> - Migration `0013` (expand-only).
> - Live check fixes: file-aware question merging, subject fallback, 429 retry plus a cheaper Re-check with automatic re-check, and removal of page `/AF` attachments (real Adobe Scan PDF now accepted).
> - Tests:
>   - API unit: 123 passed (15 new).
>   - PG integration: homework one-request flow and new staged flow passed. The full API suite has 1 failure that also fails without these changes: `test_phase1_e2e_pg` re-creates the CBSE board that an earlier test already created on a shared database.
>   - Web: 109 passed.

> **2026-12-05 — Publisher names hidden (ADR-019):**
> - No ALLEN, Vedantu or examside name reaches students: source labels, solution intros, print-module page footers, ids and figure URLs were cleaned. Figures are now served through `/api/pyq/figure`.
> - 64 publisher marketing rows that were not questions were removed, leaving 46,224 questions. NCERT Solutions: Class 12 3,837, Class 11 3,055, Class 9 1,142, Class 6 1,126.
> - Provenance is kept in the internal `source_provider` column.
> - Scraped web-page content after NCERT answers was cut (266 answers). 178 menu-only rows were removed and 13 answers hidden in question text were rescued, leaving 46,046 questions.
> - Web tests: 101 passed.

> **2026-12-05 — PYQ sections (ADR-018):** 12 sections: JEE Main 10,003, JEE Advanced 3,670, NEET UG 10,002; CBSE Board PYQ Class 12 5,029 / Class 10 5,028; NCERT Solutions Class 12 3,881, 11 3,070, 10 1,471, 9 1,143, 8 1,054, 7 807, 6 1,130 (46,288 total; 1,256 ALLEN NCERT solutions added under the owner's licence). Bank stored as `data/pyq_master.db.br` (12.2 MB). Web tests: 93 passed.

> **2026-12-04 — PYQ bank: NCERT Class 10/12 (ADR-017):** 4,110 new rows from the owner's Class 10 and Class 12 workbooks (Class 10 now 6,454, Class 12 now 7,701); ALLEN rows skipped; 2,164 pre-existing ALLEN rows in Classes 6–9/11 flagged for an owner decision. New JEE Advanced track: 3,670 official-paper questions (2006–2026); diagram placeholders now render as images. PYQ bank total 45,032. Web tests: 92 passed.

> **2026-12-04 — Content Studio removed (ADR-016):** Page, menu entry, Practice generate button, `/api/v1/content-studio/*`, the question generator and its settings are deleted. The ~2,400 published AI questions are kept. Practice's chapter picker now uses `GET /api/v1/questions/chapters`. Tests after final edit: API 120 passed, 1 skipped; PostgreSQL integration 12/12 files; web 89 passed; web type-check clean.

> **2026-12-04 — Durable private storage (ADR-015):** Homework pages, import originals and lesson-audio cache now use a private Vercel Blob store on Vercel (local directory elsewhere) behind one async storage interface; photos are shrunk in the browser to fit Vercel's ~4.5 MB request limit. Pending: connect a private Blob store to the `go4guru-api` project (until then storage stays in non-durable /tmp, logged once). Tests: API 138 passed + 12/12 PostgreSQL integration files; web 89 passed.

> **2026-12-04 — Live click-through (student account):** Verified on production: custom quiz (create → server-timed attempt → submit → 7/12 with −1 negative marking), JEE Main full mock (3 h server timer, submit, scorecard), notes (saved, persists, KaTeX), flashcards + adaptive study plan + missed-question sync (26 cards), homework photo upload (OCR → step-by-step verifier → "Verified Correct", 94%), whiteboard lesson (5 stages, avatar voice). Fixed: result review showed raw JSON (`{"selected_key":"A"}`) → "Option A"; whiteboard topic box pre-filled "Laws of Motion" so typed topics were appended to it. Known gaps: JEE mock Section B (numerical, 10 Qs) is empty because the bank has no numerical-answer questions yet; homework files still in /tmp on Vercel. Web tests: 85 passed.

> **2026-12-03 — PYQ bank filters:** The chapter list now comes from `/api/pyq?facets=true` for the selected track and subject (it previously listed every chapter of every subject). Chapters are grouped by subject or by class/exam, case variants are merged, import buckets ("Curriculum Focus", "Physics Core"…) are marked "not tagged to a chapter" and listed last, choosing a subject clears the chapter, and with all tracks and subjects selected the list asks for a subject first. Filter bar redesigned (segmented difficulty, question types from the data, removable filter chips); hard-coded "Official Question Bank" / "37,254 Authentic Questions" replaced with live counts and a non-affiliation note. Known data debt: ~9,800 imported questions sit in those untagged buckets, some CBSE board items are merged OCR text, and JEE diagram links point to a third-party CDN (rights review per AGENTS.md §13 pending). Web tests: 84 passed.

> **2026-12-03 — Classes 6–10 curriculum (ADR-014 amendment):** Science, Mathematics and Social Science for Classes 6–10 are seeded (209 new chapters, 315 total; new NCF-SE 2023 books for 6–9, rationalised books for 10). No exam-track mapping for 6–10 yet. Content Studio can generate Class 6–8 and 9–10 batches; the practice chapter picker lists them. Tests after final edit: API 124 passed, 1 skipped; PostgreSQL integration 13/13 files; web 82 passed.

---

## 1. Phase Status Summary

| Phase | Name | Status | Progress |
| :---: | :--- | :--- | :---: |
| **0** | Discovery and Foundation | **COMPLETED** | 100% |
| **1** | Core Platform | **CORE LEARNING PLATFORM IMPLEMENTED** (`F-006` editorial CMS items deferred) | 85% |
| **2** | Quiz and Assessment Engine | **COMPLETED & VERIFIED** (`F-011`, `F-012`, `F-034` DONE; `F-013` objective/numerical DONE) | 100% |
| **3** | AI Tutor & Grounded AI Architecture | **COMPLETED & VERIFIED** (`F-017`–`F-021` DONE; `F-038` baseline + parent consent implemented) | 100% |
| **4** | AI Live Classroom & Synchronized Whiteboard | **COMPLETED & VERIFIED** (`F-022`, `F-023`, `F-024`, `F-037` DONE; `F-025` language registry foundation DONE) | 100% |
| **5** | Personalized Adaptive Learning & Revision | **COMPLETED & VERIFIED** (`F-026`, `F-027`, `F-028` DONE; `F-035` in-app alerts DONE) | 100% |
| **6** | Homework AI (Upload, OCR, Analysis, Hints) | **IMPLEMENTED** (`F-029` full backend/migration/UI/tests implemented; PG18 pytest pending Python 3.12/PG18 host run) | 95% |
| **7** | Teacher, Mentor & Parent Ecosystem | **IMPLEMENTED** (`F-031`, `F-032`, `F-004`, `F-033` full backend, migration `0008`, UI & tests implemented; PG18 pytest pending host run) | 95% |
| **8** | Institutional Multi-Tenant Platform & Billing | **IMPLEMENTED** (`F-003`, `F-036` full backend, migration `0009`, `/institution` console, tenant isolation guards & tests implemented; PG18 cross-tenant pytest & PG RLS pending) | 90% |
| **9** | Examination Preparation Ecosystem (CBSE, JEE Main, JEE Adv, NEET) | **IMPLEMENTED** (`F-013`, `F-014`, `F-015`, `F-016` versioned rules, syllabus audit, verified PYQ explorer, timed mocks, analytics, formulas, revision plans & `/exams` UI built; PG18 pytest & academic dataset audit pending) | 90% |
| **10** | Multilingual Learning Expansion | **IMPLEMENTED** (`F-025` 14-language empirical registry, 6 independent modalities, UI localization + Urdu RTL/LTR math, bilingual STEM glossary, notation preservation, translation review, TTS/STT fallback, quality evals & `/languages` studio built; PG18 pytest & native academic QA pending) | 90% |
| **11** | Production Readiness & Release Hardening | **AUDITED & HARDENED (NO-GO FOR PROD)** (34-domain audit report complete; 8 safe hardening fixes verified; 6 Critical ops/DB/legal/scale blockers remain Open) | 60% |
| **12** | Mobile/PWA, Offline Sync & Load Scale | `NOT_STARTED` | 0% |

---

## 2. Phase 4 Deliverables (`F-022`, `F-023`, `F-024`, `F-037`)

- **Database Migration (`0005_phase4_classroom_whiteboard_voice.py`, rev `0005_phase4_classroom`):** Added `language_capabilities` (seeded truthfully for `en`, `hi`, `ta`, `te`, `bn`, `mr`, `kn`, `ur`), `whiteboard_assets`, `lesson_plans`, `classroom_sessions`, `classroom_events`, `whiteboard_snapshots`, `whiteboard_events`, and `voice_usage_logs`.
- **Architecture Decision (`ADR-010`):** Evaluated `tldraw` and `Excalidraw` and selected an engine-agnostic 12-opcode `@go4guru/whiteboard-schema` contract paired with a custom deterministic SVG + KaTeX canvas (`WhiteboardCanvas`) rejecting `<script>`/`javascript:`/external image URLs.
- **Voice Abstraction (`apps/api/src/modules/classroom/voice/provider.py`):** `VoiceProviderInterface`, math-to-speech normalizer + chunker, `ElevenLabsVoiceAdapter` with SHA-256 cached MP3 storage, `voice_usage_logs` metering, and honest `timed_subtitles_only` fallback when `ELEVENLABS_API_KEY` is unconfigured or upstream fails.
- **Server FSM & WebSocket Channel (`classroom/service.py`, `router.py`, `/ws/v1/classroom/{session_id}`):** Authoritative `IDLE -> READY -> PLAYING_SEGMENT -> PAUSED -> CHECKPOINT_WAIT -> DOUBT_INTERRUPTION -> COMPLETED` transitions, checkpoint verification, doubt interruption routed via `ai.public`, undo/redo/snapshot history, and `/classroom` Next.js UI.

---

## 3. Phase 5 Deliverables (`F-026`, `F-027`, `F-028`, `F-035` In-App)

- **Database Migration (`0006_phase5_adaptive_revision.py`):** Added `student_concept_mastery`, `student_misconceptions`, `learning_paths`, `learning_path_items`, `flashcards`, `student_flashcards`, `flashcard_reviews`, `study_plans`, `study_plan_items`, and `student_notifications` plus Phase 5 RBAC permissions (`learning:adaptive_read`, `revision:manage`, `notifications:read_own`).
- **Transparent Multi-Signal Mastery Engine (`learning/adaptive_engine.py`, `service.py`, `/api/v1/learning/*`):** Combines difficulty weight, hint-independent solving ratio, time-decay + multi-day retention, cross-format/context transfer, chronological improvement slope, and unresolved misconception penalties; traverses `ConceptPrerequisite` edges to schedule `remediate_prerequisite` ahead of dependent remediation and unlocks `advance` recommendations on `mastered` concepts.
- **Spaced Repetition & Study Planner (`revision/scheduler.py`, `service.py`, `/api/v1/revision/*`):** Supports `concept`, `formula`, `vocabulary`, and auto-generated `missed_question` cards from wrong practice/assessment attempts, configurable SM-2+ scheduling modulated by concept mastery, urgency-ranked due queues, time-budgeted `study_plans`, real DB revision analytics, and in-app `/api/v1/notifications`.
- **Web UI (`/adaptive`, `/revision`, `@go4guru/contracts`):** Multi-signal mastery cards, prerequisite recommendation panel, misconception resolution, adaptive learning path builder, due SM-2+ flashcard deck, missed-question sync, study plan tracker, and revision KPI cards.

---

## 4. Phase 6 Deliverables (`F-029` — Homework AI)

- **Database Migration (`0007_phase6_homework_ai.py`):** Added `homework_submissions`, `homework_files`, `homework_ocr_results`, and `homework_evaluations` with constraints, indexes, and RBAC permissions (`homework:manage_own`, `homework:review`; `parent` excluded).
- **Upload Security & Private Storage (`homework/file_security.py`):** Magic-byte sniffing (`JPEG`, `PNG`, `WebP`, `PDF`), spoofed SVG/HTML blocking, binary JPEG/PNG/WebP EXIF/metadata stripping, PDF active-content (`/JavaScript`, `/OpenAction`, `/Launch`, `/EmbeddedFile`) blocking, page/size caps, and immutable storage outside webroot via `LocalPrivateStorage`.
- **OCR, Subject-Aware Evaluation & Anti-Spoiler Hints (`homework/ocr.py`, `evaluator.py`, `service.py`, `router.py`):** Multimodal Vision OCR via `AIRouterGateway` (Gemini/OpenAI) + digital PDF text extraction + optional Tesseract CLI + honest manual-review fallback; 5-subject diagnostic evaluation (`mathematics`, `physics`, `chemistry`, `english`, `social_science` × 6 canonical error categories each); feedback validation + confidence calibration; 3-level graduated hints with complete solution hidden until explicit confirmation; OCR correction re-evaluation; and student retry tracking.
- **Web Workspace (`/homework`, `@go4guru/contracts`, `api-client.ts`):** Multi-page uploader with reordering and client validation, submission history, OCR correction drawer, step-by-step evaluation cards, diagnostic error panel, graduated hints coach, retry composer with attempt comparison, and revision recommendation links.

---

## 5. Phase 7 & Phase 8 Deliverables (`F-031`, `F-032`, `F-004`, `F-033`, `F-003`, `F-036`)

- **Database Migrations (`0008_phase7_educator_parent.py`, `0009_phase8_multitenant_institutions.py`):** Added Phase 7 tables (`guardian_links`, `parent_goals`, `teacher_classes`, `teacher_sections`, `class_enrollments`, `teacher_assignments`, `assignment_submissions`, `mentor_assignments`, `mentor_goals`, `mentor_sessions`, `mentor_follow_ups`) and Phase 8 tables (`organizations`, `schools`, `branches`, `academic_years`, `institution_batches`, `institution_memberships`, `batch_enrollments`, `institution_assessments`, `subscription_plans`, `tenant_subscriptions`) with composite `tenant_id` indexes, 3 seeded subscription plans, and granular RBAC permissions.
- **Teacher Hub (`apps/api/src/modules/teacher/*`, `/teacher`):** Class/section/student roster management, Question Bank search & question selection, assignment/quiz/test creation, submission review, AI-assisted grading draft + explicit **Teacher Override** (`PATCH /submissions/{id}/override`), class & authorized student analytics, weak concepts, and formula-injection-safe CSV export.
- **Mentor Hub (`apps/api/src/modules/mentor/*`, `/mentor`):** Assigned student roster (backend `403` for unassigned students), progress & weakness analysis, recommended interventions, goals with study-plan alignment, mentoring session logs, and follow-up task tracking.
- **Parent & Guardian Portal (`apps/api/src/modules/identity/parent_*`, `/parent`):** Verifiable guardian linking with SHA-256 hashed consent codes, revocation, privacy-preserving learning summaries (practice, mastery, weak topics, revision, homework counts, upcoming tests, family goals), printable report, and hard-locked exclusion of raw student AI tutor/homework chat transcripts (`allow_raw_ai_transcripts = False`).
- **Multi-Tenant Institutions & Subscriptions (`apps/api/src/modules/organization/*`, `apps/api/src/modules/billing/*`, `/institution`):** Tenant-scoped onboarding, schools, branches, academic years, batches, staff/student memberships, batch enrollment, institutional assignments/tests, tenant reports + CSV export, and backend subscription entitlement/seat-quota enforcement. Architecture and authorization documented in [docs/PHASE_7_8_TENANT_AND_AUTHZ_MODEL.md](PHASE_7_8_TENANT_AND_AUTHZ_MODEL.md).
- **Host PG18 Verification Pending:** Run `alembic upgrade head && pytest apps/api/tests/integration/test_phase7_educator_parent_pg.py apps/api/tests/integration/test_phase8_multitenant_pg.py` on the Python 3.12 + PG18 host.

---

## 6. Phase 9 Deliverables (`F-013`, `F-014`, `F-015`, `F-016` — Examination Preparation Ecosystem)

- **Database Migration (`0010_phase9_exam_prep_ecosystem.py`):** Added `exam_syllabus_chapters` (with explicit `audit_verified`, `audited_by`, `audited_at`), `exam_formula_sheets`, and `exam_revision_plans`; idempotently seeded all 4 canonical `exam_tracks` (`CBSE_BOARD`, `JEE_MAIN`, `JEE_ADVANCED`, `NEET`), v2 versioned `exam_patterns`, and RBAC permissions (`exam_prep:read`, `exam_prep:manage`).
- **API & Web Workspace (`/api/v1/exam-prep/*`, `/exams`):** Track switcher, versioned pattern selector, honest coverage audit disclosure banner, syllabus & chapter/topic practice launchers, verified PYQ explorer (strict provenance guard), server-timed mock generator, post-attempt detailed solutions viewer, pacing/weakness analytics, KaTeX formula sheets, and revision plan builder. Architecture documented in [docs/PHASE_9_EXAM_PREP_ARCHITECTURE.md](PHASE_9_EXAM_PREP_ARCHITECTURE.md).

---

## 7. Phase 10 Deliverables (`F-025` — Multilingual Learning Expansion)

- **Database Migration (`0011_phase10_multilingual_expansion.py`):** Expanded `language_capabilities` with 15 empirical governance columns (`script_name`, `capability_status`, `testing_status`, `availability_status`, `ui_supported`, `explanation_supported`, `bilingual_supported`, `stt_provider`, `translation_provider`, `question_supported`, `answer_supported`, `fallback_language_code`, `quality_score_pct`, `last_evaluated_at`, `provider_matrix_jsonb`), upserted all 14 languages (`en`, `hi`, `bn`, `ta`, `te`, `mr`, `gu`, `kn`, `ml`, `pa`, `ur`, `or`, `as`, `sa`) truthfully without claiming universal parity, added `bilingual_explanation_mode` on `user_profiles`, added `operation_type` on `voice_usage_logs`, and created `multilingual_glossary_terms` (22 STEM seeds), `translation_entries`, and `language_quality_evaluations` with RBAC permissions (`multilingual:read`, `multilingual:translate`, `multilingual:review`, `multilingual:manage`).
- **Pure Logic, Voice Abstraction & REST APIs (`classroom/multilingual_*`, `classroom/voice/provider.py`, `/api/v1/languages/*`, `/api/v1/voice/*`):** Deterministic 6-modality fallback resolution (`ui`, `explanation`, `voice`, `subtitle`, `question`, `answer`), LaTeX/SI/chemical notation protection & post-translation verification, bilingual STEM explanation builder, ElevenLabs TTS + Scribe STT abstraction with honest captions/text fallback, academic translation review queue, and empirical language quality evaluation suite.
- **Web Workspace (`/languages`, `LanguageProvider`, `MathText`):** Global UI localization with per-key English fallback & live `<html lang>` + Urdu RTL (`dir="rtl"`) while forcing `dir="ltr"` on KaTeX math blocks; 5-tab Multilingual Learning Studio (6-Modality Preferences, Capability Registry, Bilingual & Voice Lab, STEM Terminology, Translation Review & QA). Architecture documented in [docs/PHASE_10_MULTILINGUAL_ARCHITECTURE.md](PHASE_10_MULTILINGUAL_ARCHITECTURE.md).
- **Verification Observed:**
  - Python `py_compile`: 19/19 Phase 10 backend `.py` files passed.
  - Python pure-stdlib unit & language-evaluation tests (`apps/api/tests/unit/test_phase10_multilingual_logic.py`): 11/11 passed.
  - TypeScript pure helper tests (`apps/web/src/lib/multilingual-helpers.test.ts` via `node:test`): 5/5 passed.
  - Vitest web suite (`npm test`): verified across all 10 test files (including `phase10.test.tsx`).
  - **Host PG18 Verification Pending:** Run `alembic upgrade head && pytest apps/api/tests/integration/test_phase10_multilingual_pg.py` on the Python 3.12 + PG18 host.

---

## 8. Phase 11 Deliverables (Production Readiness & Release Hardening)

- **34-Domain Production-Readiness & Release-Readiness Report:** Published [docs/PHASE_11_PRODUCTION_READINESS_REPORT.md](PHASE_11_PRODUCTION_READINESS_REPORT.md) classifying all findings across `Critical` (6 Open), `High` (4 Fixed & Verified, 5 Open), `Medium` (3 Fixed & Verified, 3 Open), and `Low` (1 Fixed & Verified, 2 Open) with an honest **NOT READY FOR PRODUCTION (NO-GO)** verdict while Critical blockers remain.
- **In-Scope Hardening Applied & Verified:**
  - `apps/web/src/lib/auth-context.tsx`: Removed `window.sessionStorage` JWT persistence; access tokens remain strictly in React memory with HttpOnly cookie refresh.
  - `apps/api/src/core/hardening.py` & `apps/api/src/core/rate_limit.py` & `apps/api/src/modules/identity/router.py`: Added Redis-backed fixed-window auth brute-force rate limiting (`429 RATE_LIMITED` + `Retry-After`) across `/register`, `/login`, `/refresh`, `/mfa/verify`, plus `Origin` allowlist verification on cookie-based `/refresh`.
  - `apps/api/src/core/config.py`, `core/middleware.py`, `core/health.py`, `main.py`: Enforced strict staging/production config invariants, mounted `TrustedHostMiddleware` in staging/production, disabled Swagger/ReDoc/OpenAPI in `production`, added API CSP + HSTS headers, and unified `PLATFORM_PHASE = "phase_11_production_readiness"`.
  - `apps/api/src/modules/classroom/router.py`, `service.py`, `apps/web/src/lib/api-client.ts`, `classroom/page.tsx`: Enforced WebSocket `Origin` validation, moved browser classroom WebSocket auth to `go4guru.v1` subprotocol first-frame auth (removed `?token=` from URLs and disabled query tokens in `production`), and enforced strict flat `.mp3` cached-audio filename validation.
  - `apps/web/next.config.ts`: Added `Permissions-Policy` and `Strict-Transport-Security` headers while preserving iframe embedding.
- **Directly Observed Verification Results (After Final Edit):**
  - Python `py_compile`: 11/11 modified/new backend files passed.
  - Python pure-stdlib unit suites (`test_phase7_phase8_logic.py`, `test_phase9_exam_prep_logic.py`, `test_phase10_multilingual_logic.py`, `test_phase11_hardening_logic.py`): **35 / 35 passed**.
  - TypeScript pure helper tests (`exam-prep-helpers`, `multilingual-helpers`, `homework-helpers` via `tsx --test`): **15 / 15 passed**.
  - Vitest web suite (`npm test`): **11 / 11 test files, 24 / 24 tests passed** (including `phase11_hardening.test.tsx`).
  - Dependency audit (`bun audit`): 20 advisories observed (3 critical dev, 3 high, 12 moderate, 2 low) — tracked honestly under `HIGH-05`.
  - Live Chromium + HTTP verification: confirmed security headers on `http://localhost:3000/`, zero horizontal overflow at `1440x900` and `390x844` across `/`, `/exams`, `/languages`, `/institution`, `/login`, semantic landmarks, zero uncaught JS exceptions, and empty `sessionStorage`/`localStorage`.

---

## 9. Documented Limitations & Production Exit Criteria

1. **Architecture & Audit Docs:** See [docs/PHASE_11_PRODUCTION_READINESS_REPORT.md](PHASE_11_PRODUCTION_READINESS_REPORT.md), [docs/PHASE_5_ALGORITHM_AND_LIMITATIONS.md](PHASE_5_ALGORITHM_AND_LIMITATIONS.md), [docs/PHASE_6_IMPLEMENTATION_PLAN.md](PHASE_6_IMPLEMENTATION_PLAN.md), [docs/PHASE_7_8_TENANT_AND_AUTHZ_MODEL.md](PHASE_7_8_TENANT_AND_AUTHZ_MODEL.md), [docs/PHASE_9_EXAM_PREP_ARCHITECTURE.md](PHASE_9_EXAM_PREP_ARCHITECTURE.md), and [docs/PHASE_10_MULTILINGUAL_ARCHITECTURE.md](PHASE_10_MULTILINGUAL_ARCHITECTURE.md).
2. **Blocking Production Exit Criteria:** Close `CRIT-01` through `CRIT-06` (live PG18 migrations & cross-tenant pytest run, PostgreSQL RLS, continuous async worker, production IaC/backups/DR/monitoring/alerting, legal/DPDP & academic dataset sign-off, and `F-006`/`F-040` readiness) plus `HIGH-05` through `HIGH-09` before declaring production readiness.
3. **Next Phase (`Phase 12`):** Mobile/PWA, camera upload polish, offline sync & load scale (`F-040`).
