# Architecture Decision Records (ADR) — WebChoTreEm

> Settled decisions across the project. Incoming AIs **must respect** these decisions unless Long explicitly asks to revisit them.

---

## ADR-001: Model-Agnostic AI Harness (`AGENTS.md` + `docs/` + `tasks/`)
- **Date:** 2026-12-19
- **Status:** Accepted
- **Context:** Different AI coding agents may be used across different phases; chat history does not transfer across tools/sessions.
- **Decision:** Keep `AGENTS.md` as the Single Source of Truth, `CLAUDE.md` and `GEMINI.md` as thin entrypoints, and persist state in `docs/` and `tasks/`.
- **Consequences:** Any incoming AI can onboard immediately and must complete the End-of-Session Handoff Protocol.

---

## ADR-002: Separated Frontend/Backend Stack with Docker & Cloud Targets (Vercel + Render + Neon + R2/MinIO)
- **Date:** 2026-12-19
- **Status:** Accepted
- **Context:** Long requested a full, strictly governed web architecture with Docker support, fast AI-assisted development, full ownership of business logic, and deployment on Vercel (FE) + Render (BE) + Neon (Postgres).
- **Decision:**
  - Monorepo with **React 19 + Vite + TypeScript + Tailwind + PWA** (`apps/web`), **NestJS + Prisma** (`apps/api`), and `packages/shared-types`.
  - Local & CI infrastructure via **Docker Compose** (`postgres`, `minio`, `api`, `web`).
  - S3-compatible storage abstraction (`@aws-sdk/client-s3`) pointing to **MinIO** locally and **Cloudflare R2** (or compatible S3) in production so Render's ephemeral disk never loses uploaded media.
- **Consequences:** Consistent local/CI environments via Docker; clean separation between 60fps child game UI and API; requires CORS + Bearer/cross-origin auth handling between Vercel and Render.

---

## ADR-003: Admin-Only Account Provisioning & Child-Friendly Login Modes
- **Date:** 2026-12-19
- **Status:** Accepted
- **Context:** Target users are children aged 4–8 in a scientific research context alongside Teachers, Parents, and Admin. Public self-signup would risk unauthorized users or broken class/parent-child links.
- **Decision:**
  - **Only `ADMIN`** can create accounts (`TEACHER`, `PARENT`, `CHILD`), create classes, assign teachers to classes, enroll children, and link parents to children. Other roles can only log in.
  - Children support two play-entry modes: (1) Class `join_code` + tapping their Avatar/Name (+ optional picture/PIN), and (2) Adult "Child Mode" launched from a logged-in Teacher/Parent session (locked behind an adult PIN to exit).
- **Consequences:** Zero public registration endpoints; strict RBAC guards on every route; seamless usability for 4–8 year olds.

---

## ADR-004: Hybrid Audio Pipeline (Pre-recorded S3/MinIO + Web Speech API Fallback)
- **Date:** 2026-12-19
- **Status:** Accepted
- **Context:** Children aged 4–8 may not read fluently, requiring spoken questions, options, and encouraging feedback.
- **Decision:** Support uploading pre-recorded MP3/WAV files per question/feedback to S3/MinIO (played via Web Audio API with Audio Guard to prevent overlapping audio), automatically falling back to browser Web Speech API (`vi-VN`) when no audio file is attached.
- **Consequences:** Works immediately with TTS out of the box and upgrades seamlessly to human/studio voice recordings without changing game code.

---

## ADR-005: Retry-Until-Correct Gameplay with First-Attempt Research Telemetry & Dual Input
- **Date:** 2026-12-19
- **Status:** Accepted
- **Context:** The 3 games encourage positive learning (retry on wrong answer until correct), while the scientific study needs objective accuracy and reaction-time metrics.
- **Decision:**
  - UI lets children retry wrong answers until correct (with gentle feedback), while backend records **every attempt** (`attempt_number`, `selected_key`, `is_correct`, `response_time_ms`) and computes first-try accuracy.
  - Exportable to CSV/Excel with an `anonymize` toggle (`student_code` vs full name).
  - Game 2 (Egg Picker) supports **both** Pointer Events drag-and-drop and 2-step tap (tap egg → tap basket) across PC, tablet, and mobile.
- **Consequences:** Preserves child-friendly encouragement while giving researchers clean, granular data.

---

## ADR-006: Extensible QuizEngine + GameRegistry & Custom Responsive SVG/Motion Graphics
- **Date:** 2026-12-19
- **Status:** Accepted
- **Context:** More games and question packs will be added in future phases, and the web app must render smoothly on all screen sizes (PC, tablet, phone).
- **Decision:**
  - Separate `QuizEngine` (state, audio, telemetry) from `GameScene` modules registered via `GameRegistry`, driven by standardized `QuestionPack` + optional question/option images + `progression_type` metadata.
  - Use custom responsive **Vector/SVG + CSS/Motion** animations (`transform`/`opacity` only for 60fps) + PWA support.
- **Consequences:** Adding a new game only requires a new Scene component + Registry entry; layouts stay crisp on every screen size.

---

## ADR-007: 3-Tier Automated Testing, Mocking & Full GitHub Actions CI
- **Date:** 2026-12-19
- **Status:** Accepted
- **Context:** Long acts as coordinator/reviewer while AI agents implement phases; strict automated verification is required to prevent regressions.
- **Decision:** Enforce 3 testing layers (Backend Jest+Supertest RBAC matrix against Postgres; Frontend Vitest with mocked AudioContext/TTS/MSW; Playwright E2E on Desktop + Mobile viewports) plus full GitHub Actions CI (lint, typecheck, unit/integration, E2E, Docker build check).
- **Consequences:** Higher initial setup rigor in Phase 1, guaranteeing safe handoffs and high confidence for every subsequent phase.

---

## ADR-008: Stitch-First UI Design Gate Before Frontend Coding
- **Date:** 2026-12-19
- **Status:** Accepted
- **Context:** Long requested designing all UI screens on **Stitch** (via Stitch MCP) first and approving the visual designs before writing frontend application code, ensuring a cohesive, child-friendly aesthetic across all phases and screens (Desktop, Tablet, Mobile).
- **Decision:**
  - Create a dedicated **WebChoTreEm** project and Design System on Stitch before implementing UI pages in Phase 1 (`Login`, `Child Class Join`), Phase 2 (`Play Hub`, `SafeGarden`, `EggPicker`, `CareGarden`, `QuestionModal`), and Phase 3 (`Admin/Teacher/Parent Dashboards`).
  - Never commit or store Stitch API keys inside the repository; interact through the authenticated Stitch MCP server and reference only the Stitch `projectId` / `screenId` / exported `DESIGN.md` tokens in `docs/`.
- **Consequences:** Every UI screen has an approved visual blueprint and consistent design tokens before frontend coding starts, preventing rework across AI handoffs.

---

## ADR-009: Self-Audit Security, Runtime & Telemetry Hardening
- **Date:** 2026-12-19
- **Status:** Accepted
- **Context:** Self-audit of the initial plan revealed subtle production risks: Safari/iPad blocking cross-site cookies between Vercel & Render, children escaping Adult "Child Mode" via browser refresh/Back, rate-limit/PII leaks on class join codes, duplicate attempts from rapid tapping or offline retries, Render 512MB RAM limits during media uploads, and Node 26 host vs LTS stability.
- **Decision:**
  - Pin **Node 22 LTS + pnpm 9 (via corepack)** and **Prisma 6** in Docker & CI.
  - Use **Bearer Access JWT + DB-backed Refresh Token Rotation** (Safari/iPad-safe across Vercel ↔ Render), **Rate Limiting (`@nestjs/throttler`)** on auth/join endpoints, and `display_name` (nickname) on class-join screens.
  - Enforce server-backed **Child Mode lock** (`is_child_mode_locked` + `users.exit_pin_hash`) so refreshing or navigating to `/dashboard` keeps the child inside `/play` until adult PIN verification.
  - Use **Presigned S3 PUT URLs** for direct browser→MinIO/R2 uploads, **idempotent `client_attempt_id`** + resumable `play_sessions`, and **dynamic `N`-question scaling** across all 3 games.
  - Separate `bootstrap:admin` (idempotent CLI from env vars) and `seed:questions` from dev-only demo seeding.
- **Consequences:** Eliminates cross-device auth failures, research data duplication, and classroom privacy/escape bugs before writing a single line of code.

---

## ADR-010: Local S3 Container (`rustfs/rustfs`) & npm Workspaces
- **Date:** 2026-12-19
- **Status:** Accepted
- **Context:** During live Docker Compose verification, public Docker pulls of `minio/minio` and `quay.io/minio/mc` failed with pull access denied / 401 Unauthorized, and the host machine had `npm` built in without global `pnpm`.
- **Decision:** Use **`rustfs/rustfs:latest`** (Apache-2.0, publicly pullable, 100% S3-compatible) as the local Docker S3 service matching Production Cloudflare R2 via the exact same `@aws-sdk/client-s3` Presigned URL code, and standardize on native **npm workspaces** (`package-lock.json`) across local, Docker (Node 22 LTS), and GitHub Actions CI.
- **Consequences:** Zero-friction `docker compose up` and `npm ci` on any developer machine or CI runner without registry login walls or global package manager installs.

---

## ADR-011: Realistic Preschool Toy-Craft Aesthetic & Special Game Mechanics for All 3 Games
- **Date:** 2026-12-19
- **Status:** Accepted (Approved by Long)
- **Context:** Long rejected both generic AI-watercolor fantasy art (felt unrealistic) and overly plain single-click quiz screens (boring for kids 4–8). Each game needed a grounded Vietnamese preschool context, tactile real-world controls, and a motivating reward progression.
- **Decision:**
  - **Visual Language:** Tactile preschool toy-craft & warm botanical clean UI (Stitch `projects/6691488799680761374`), combining HTML5 Canvas 2D / interactive SVG animations with crisp 3D-pressable tactile buttons (`lucide-react` icons, WCAG AA contrast, zero AI-art clutter).
  - **Game 1 (`safe_garden`):** 3 real-life location zones (Sân trường 1–10 → Siêu thị & Công viên 11–20 → Khu phố An toàn 21–30), "Dừng gió" accessibility toggle for 4–5yo, and a 6-item Safety Cabinet unlocking every 5 stars.
  - **Game 2 (`egg_picker`):** Wooden toy claw-machine controls (`← Trái`, `GẮP TRỨNG!`, `Phải →` PLUS direct drag/tap) across 3 animal stages (Hen 1–3, Duck 4–6, Ostrich 7–10) unlocking 10 playground items in "Sân Chơi Mơ Ước".
  - **Game 3 (`care_garden`):** Kindergarten balcony nature corner with dynamic Plant Need callouts and a 4-tool gardening tray (Seeds & Trowel, Watering Can, Organic Fertilizer, Harvest Basket) where choosing the matching tool opens the question.
- **Consequences:** All 3 games remain powered by the single shared `QuizEngine` and Backend telemetry API while delivering genuinely distinct, memorable, child-friendly gameplay.

---

## ADR-012: Pre-Reader Visual & Audio-First UX (Minimal Text & Numbers on Child Screens)
- **Date:** 2026-12-19
- **Status:** Accepted (Requested by Long)
- **Context:** Target players are 4–8 year old Vietnamese preschoolers who cannot read paragraphs or track multi-digit fractions (`1/30`, `Level 1/10`, `0/10`, `25 sao`, `A/B/C`).
- **Decision:**
  - **Replace numbers & fractions on child screens** with visual indicators: golden star rows, animal thumbnails (`sprite-hen`, `sprite-duck`, `sprite-ostrich`), 3 egg silhouettes, 3 growth-stage icons, glowing target rings, and color-coded geometric shapes (Circle/Star/Heart) instead of `A/B/C`.
  - **Audio-First Controls:** Every child screen & answer card features prominent round speaker buttons (`Volume2`) to hear instructions, garden names, questions (auto-read on open), and individual answer options.
  - **Exact Research Numbers Stay in Adult Dashboards:** Full counts, first-try accuracy, and `responseTimeMs` continue to be logged accurately in PostgreSQL and displayed in Adult **Nhật Ký Hành Trình** & CSV exports.
- **Consequences:** 4–5 year olds can play independently by sight and sound without literacy barriers, while 6–8 year olds and educators retain clear short labels and complete quantitative analytics.

---

## ADR-013: Pre-Reader (3–6yo) Sequential Audio-Highlight, Whole-Card Pictograms & S3 Presign Hardening
- **Date:** 2026-12-19
- **Status:** Accepted (Approved by Long after full QA Audit)
- **Context:** Comprehensive QA & 3–6yo pre-reader testing exposed literacy barriers (`QuizModal` only auto-read prompts without reading A/B/C, 0/90 options had visual cues, mobile answer hit-boxes shrank to `22px`, `ChildJoinPage` ignored `avatarKey` and lacked `ICON_SEQ` picture PIN) plus P0 system defects (`StorageService` signed internal Docker `http://s3:9000` with AWS SDK v3 default empty CRC32 checksums, `test:e2e` truncated dev DB, `SafeGardenScene` hardcoded 30 questions, `AnalyticsService` dropped class progress to 0% on latest single session and duplicated `frequentMistakes`).
- **Decision:**
  - **Pre-Reader Audio & Touch UX:** Add cancellable `AudioManager.speakSequence` (caching `vi-VN` voice via `voiceschanged`) to auto-read Prompt → Option A → B → C with live card highlight; make entire `QuizModal` cards clickable (`≥ 128px` mobile / `210px` desktop) with neutral context-matched pictograms (`option-visuals.tsx`) and `48×48px` corner speakers; add 8 animal avatars + `ICON_SEQ` picture PIN + big tactile keypad on `ChildJoinPage`; keep every child-facing touch target `≥ 48×48px`.
  - **S3 Presigned URLs & Safe E2E:** Sign Presigned PUT URLs with `S3_PUBLIC_ENDPOINT` and `requestChecksumCalculation: 'WHEN_REQUIRED'`, auto-bootstrap local RustFS bucket/CORS/public-read (`us-east-1`), and block `rbac-and-play.e2e-spec.ts` from truncating non-test DBs unless explicitly on a test DB or `ALLOW_E2E_DB_RESET=true`.
- **Consequences:** 3–6 year old non-readers can navigate and answer completely via sight & sound across Desktop and Mobile (`0` touch-target violations, `0px` claw drift, `0` console errors), direct browser S3 image/audio upload & playback works out-of-the-box, and research analytics stay accurate across multi-child classes.

---

## ADR-014: Strict Admin vs Teacher Governance Boundary & Unified Sticky Left Sidebar
- **Date:** 2026-12-19
- **Status:** Accepted (Requested by Long)
- **Context:** Long clarified that each classroom has distinct games, question packs, and student progress managed solely by its assigned **Teacher**, while **Admin** strictly manages user accounts, classrooms/links, and the global Game Template catalog (NOT lessons, question packs, or student progress statistics). In addition, Long requested a compact sticky left sidebar across Admin, Teacher, and Parent portals so navigation remains pinned when scrolling.
- **Decision:**
  - **Strict RBAC Separation:**
    - **`ADMIN`:** Manages `/admin/*` (accounts, classes, parent-child links) and Game Template catalog (`POST/PATCH /games`). Explicitly blocked (`403 Forbidden`) from `/questions/*`, `/games/assignments`, `/storage/presign-upload`, `/analytics/journey`, `/analytics/export.csv`, and `/auth/child-mode/enter`.
    - **`TEACHER`:** Exclusively manages per-class game assignments (`GET/POST/PATCH/DELETE /games/assignments`), question packs & questions (`/questions/*` including `POST /questions/packs/:id/clone` to duplicate shared starter templates into class-editable packs), S3 media uploads, class learning progress analytics & CSV exports, and Child Mode for their classes.
    - **`PARENT`:** Views progress & frequent mistakes of linked children (`/analytics/journey`) and launches Child Mode.
  - **Unified Sticky Left Sidebar (`AdultSidebarLayout`):** Shared sticky full-height left sidebar (`lg:sticky lg:top-0 lg:h-screen`) across Admin, Teacher, and Parent dashboards (plus sticky compact nav bar on mobile), eliminating floating top action bars.
- **Consequences:** Clear operational governance per class, zero accidental cross-role lesson edits by Admin, and effortless single-click navigation while scrolling long question lists or reports.

---

## ADR-015: Unified Teacher Games & Questions Workspace, Clonable Timed Competitions, Lifecycle Statuses & Achievement Leaderboard
- **Date:** 2026-12-19
- **Status:** Accepted (Requested by Long)
- **Context:** Long refined the Teacher workflow so that (1) Teachers no longer have a button or API path to switch into Child Mode ("Bật Góc của bé" is strictly Parent-only; in class, children log in with their own class code/avatar/PIN), (2) the separate `"Trò chơi theo lớp"` sidebar tab is eliminated in favor of a single unified **`Trò chơi & Câu hỏi`** workspace where Teachers create, duplicate/clone core games into multiple independent class games, rename games (`customTitle`), upload custom cover images (`customCoverUrl` via S3), set short competition countdown timers (`timeLimitSeconds`), and manage full game lifecycle (`ACTIVE`, `HIDDEN`, `ARCHIVED`, `DELETE`) alongside inline question editing, and (3) Teachers have an **Achievement Score & Reward Leaderboard** (`leaderboard`) in **`Thống kê & Thành tích`** to rank children and hand out rewards after short timed classroom sessions.
- **Decision:**
  - **Parent-Only Child Mode:** Restrict `POST /auth/child-mode/enter` strictly to `@Roles(UserRole.PARENT)` (plus defense-in-depth `ForbiddenException` in `AuthService.assertAdultCanLaunchChild`), and omit `primaryAction` from Teacher's `AdultSidebarLayout`.
  - **Clonable & Customizable Class Games (`GameAssignment`):** Add `AssignmentStatus` (`ACTIVE | HIDDEN | ARCHIVED`), `customTitle`, `customCoverUrl`, and `timeLimitSeconds` to `GameAssignment`. Allow multiple active assignments per class using the same core `Game` template. Add `POST /games/assignments/:id/duplicate` (cloning both the assignment and its `QuestionPack` + questions), `POST /games/assignments/:id/detach-pack` (1-click unlocking of shared template packs into editable class packs), and `DELETE /games/assignments/:id`.
  - **Short Timed Classroom Competition & Leaderboard:** Display custom titles, S3 cover photos, and countdown timers (`MM:SS` with gentle time-up summary) on `/play` and `/play/game/:assignmentId`. Compute ranked `leaderboard` in `GET /analytics/journey` (`totalScore = firstTryCorrect * 10 + retryCorrect * 5 + completedGames * 20`, tie-broken by `firstTryAccuracyPct DESC`, `avgResponseTimeMs ASC`) with `GOLD | SILVER | BRONZE | STAR` reward badges, filterable by class, specific game (`assignmentId`), and child, plus a dedicated mobile stacked-card leaderboard view (`md:hidden`) and accurate empty-class states. The completion bonus applies only when every question in the session was answered correctly; restarting an unfinished session does not count as completing a game.
- **Consequences:** Teachers manage every game variation, cover photo, question set, visibility/archive state, and post-session reward ranking from 2 crisp sidebar tabs (`Thống kê & Thành tích` and `Trò chơi & Câu hỏi`), verified with 6/6 isolated E2E tests and full 4-role Desktop (`1440px`) + Mobile (`390px`) browser QA.

---

## ADR-016: Unified 3-Role Model (`ADMIN | TEACHER | CHILD`), Hover-to-Read Options & Account-Backed Child Settings
- **Date:** 2026-12-19
- **Status:** Accepted (Requested by Long)
- **Context:** Long simplified the product workflow and demo setup:
  1. Remove the 4 unused `isComingSoon` placeholder games so the catalog strictly contains the **3 real core games** (`safe_garden`, `egg_picker`, `care_garden`), and provide a clean database reset (`npm run reset:clean`) with zero pre-seeded classes, accounts, or lectures so Long can demo full onboarding from scratch.
  2. Retire the separate `PARENT` role, join-code/PIN child login, and `Đổi bé` / Child-Mode PIN lock; **Children and Parents now share a single `CHILD` account** authenticated directly via **Email + Password** (`/login`).
  3. Replace `Đổi bé` on `/play` with **`Nhật kí hành trình`** (`/play/journey`, backed by `GET /analytics/journey` with `@Roles(UserRole.TEACHER, UserRole.CHILD)`), displaying a clean 2-column progress view of the games currently active in the child's class.
  4. Change `QuizModal` audio behavior so opening a question **only reads the question prompt**, and **hovering the mouse over an option card reads only that option's answer** (with corner speaker buttons preserved for touch devices).
  5. Add an account-backed **`Cài đặt`** screen (`/play/settings`, persisted in `ChildProfile.settingsJson` + `localStorage` cache) supporting font size (`normal | large | xlarge`), voice gender (`female | male`), speech speed (`slow | normal | fast`) with live voice preview, separate voice volume & SFX toggle, auto-read / hover-read toggles, nickname & animal avatar customization, and password change.
  6. Support **full game replay (`forceRestart`)** across `/play`, `/play/game/:assignmentId`, and all 3 game scenes so children can replay completed or in-progress games from question 1 while preserving prior session/attempt history for research analytics.
- **Decision:**
  - Update `UserRole` across Prisma, `shared-types`, NestJS RBAC guards, and React to `ADMIN | TEACHER | CHILD`.
  - Authorize `UserRole.CHILD` on `GET /analytics/journey` scoped strictly to `actor.userId` and active assignments of the child's class.
  - Add `settingsJson` on `ChildProfile`, `PATCH /auth/child-settings`, and `PATCH /auth/change-password`.
  - Implement `ChildSettingsProvider`, `ChildSettingsPage` (`/play/settings`), `ChildJourneyPage` (`/play/journey`), and pointer-armed hover-to-read in `QuizModal`.
  - Add `forceRestart?: boolean` to `StartPlaySessionDto` (`POST /play/sessions/start`), closing any prior `IN_PROGRESS` session and starting a fresh session (`?restart=1` from `/play` or in-game `Chơi lại` button).
- **Consequences:** Frictionless Email + Password login for families, zero confusing PIN/role-switching steps, customizable font & male/female TTS voice synced across devices, full replayability without losing telemetry history, and a clean blank-slate database ready for live demonstration.
