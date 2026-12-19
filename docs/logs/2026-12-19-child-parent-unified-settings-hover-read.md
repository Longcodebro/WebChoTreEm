# Handoff Log: 3-Role Unified Child/Parent Account, Hover-to-Read, Account Settings, Replay & Clean Demo Reset (`ADR-016`)

- **Date:** 2026-12-19
- **Agent / Model:** Antigravity
- **Phase / Task:** Post-UI+ Refinements (`ADR-016`) — Child/Parent side completed; Teacher & Admin queued next.

## Summary of Changes
1. **Strictly 3 Core Games & Clean Blank-Slate Demo Reset (`npm run reset:clean`):**
   - Extracted `CORE_GAMES` (`safe_garden`, `egg_picker`, `care_garden`) into `apps/api/prisma/core-games.ts`.
   - Removed the 4 redundant `isComingSoon` placeholder games (`learning_garden`, `rest_garden`, `listening_garden`, `voice_garden`) from `seed-questions.ts`, `bootstrap-admin.ts`, and PostgreSQL.
   - Added `apps/api/prisma/reset-clean.ts` (`npm run reset:clean`) to wipe all classes, non-admin accounts, question packs/lectures, questions, assignments, and sessions while keeping 1 Admin (`admin@vuonquyencuabe.vn` / `Admin123!`) and the 3 core game frameworks; cleaned leftover S3 objects in `vuon-quyen-media`.
2. **Merged Child + Parent into Unified 3-Role RBAC (`ADMIN | TEACHER | CHILD`):**
   - Removed `UserRole.PARENT`, `ParentChildLink`, join-code/PIN child login, `ChildJoinPage.tsx`, and Child-Mode PIN lock/unlock across Prisma, `packages/shared-types`, NestJS guards/controllers, and React.
   - Updated `POST /auth/login` and `POST /admin/users/child` so every `CHILD` account logs in directly via **Email + Password**.
   - Updated `GET /analytics/journey` RBAC to `@Roles(UserRole.TEACHER, UserRole.CHILD)` scoped strictly to `actor.userId` and active games of the child's class.
   - Replaced `Đổi bé` on `/play` with **`Nhật kí hành trình`** (`/play/journey` in `ChildJourneyPage.tsx`) displaying a clean 2-column progress grid of active class games.
3. **Prompt-Only Auto-Read & Hover-to-Read Options (`QuizModal.tsx`):**
   - Opening a question reads **only the question prompt** (no automatic A → B → C chain).
   - Moving the mouse pointer onto an option card highlights that card and speaks **only that option's answer**, while preserving the `48×48px` corner speaker button for touch devices.
4. **Account-Backed Settings (`ChildSettingsPage.tsx` at `/play/settings`):**
   - Added `settingsJson` on `ChildProfile`, `PATCH /auth/child-settings`, and `PATCH /auth/change-password`.
   - Upgraded `AudioManager` and `ChildSettingsProvider` to support font size (`normal | large | xlarge`), Vietnamese Female/Male voice (stripping `"Vietnam"/"Vietnamese"` before matching `"Nam"`), speech speed (`slow | normal | fast`) + live preview, voice volume (`0–100%`), SFX toggle, auto-read / hover-read toggles, nickname & 8 animal avatars, and password change.
5. **Full Game Replay (`forceRestart`):**
   - Added `forceRestart?: boolean` to `StartPlaySessionDto` (`POST /play/sessions/start`) to close any prior `IN_PROGRESS` session (preserving history) and start a fresh session from question 1.
   - Wired `?restart=1` on completed cards in `PlayHubPage.tsx`, in-game `Chơi lại` HUD button in `SafeGardenScene.tsx`, `EggPickerScene.tsx`, and `CareGardenScene.tsx`, and `Chơi lại` buttons in `GamePlayPage.tsx` completion/time-up overlays.

## Files Created / Modified
- **Database & Seeds:** `apps/api/prisma/schema.prisma`, `apps/api/prisma/core-games.ts`, `apps/api/prisma/reset-clean.ts`, `apps/api/prisma/bootstrap-admin.ts`, `apps/api/prisma/seed-questions.ts`, `apps/api/prisma/seed-dev.ts`, `package.json`, `apps/api/package.json`
- **Shared Types:** `packages/shared-types/src/index.ts`
- **Backend API:** `apps/api/src/common/types/auth-user.type.ts`, `apps/api/src/common/decorators/roles.decorator.ts`, `apps/api/src/common/guards/jwt-auth.guard.ts`, `apps/api/src/common/guards/roles.guard.ts`, `apps/api/src/auth/*`, `apps/api/src/admin/*`, `apps/api/src/games/*`, `apps/api/src/analytics/*`, `apps/api/test/rbac-and-play.e2e-spec.ts`
- **Frontend Web:** `apps/web/src/App.tsx`, `apps/web/src/core/api.ts`, `apps/web/src/core/auth-context.tsx`, `apps/web/src/core/child-settings-context.tsx`, `apps/web/src/core/audio-manager.ts`, `apps/web/src/core/audio-manager.spec.ts`, `apps/web/src/core/question-import.ts`, `apps/web/src/core/question-import.spec.ts`, `apps/web/src/engine/game-types.ts`, `apps/web/src/engine/QuizModal.tsx`, `apps/web/src/engine/QuizModal.spec.tsx`, `apps/web/src/games/{SafeGardenScene,EggPickerScene,CareGardenScene}.tsx`, `apps/web/src/pages/{AdultLoginPage,AdminPortalPage,JourneyLogPage,QuestionBankPage,PlayHubPage,GamePlayPage,ChildJourneyPage,ChildSettingsPage}.tsx` (removed `ChildJoinPage.tsx`)
- **Docs:** `docs/DECISIONS.md` (`ADR-016`), `docs/PROGRESS.md`, `docs/logs/2026-12-19-child-parent-unified-settings-hover-read.md`

## Verification & Checks Run
- `npm run format:write && npm run verify && npm run build` — **PASS** (`0` lint/format/typecheck errors; `shared-types` 3/3, `api` 6/6, `web` 14/14 Vitest tests; Vite PWA build OK).
- `docker compose up -d --build api` — **PASS** (`vuonquyen-api` rebuilt and running on `:4000`).
- Browser Visual QA (`1440×900` & `390×844` on `/login`, `/play`, `/play/settings`, `/play/game/...`, `/play/journey`) — **PASS** (`0` console errors, `0` failed network requests, `0` horizontal overflow, DB-backed settings persistence verified).
- `npm run reset:clean` — **PASS** (verified DB has `3` core games, `1` Admin `admin@vuonquyencuabe.vn`, `0` classes/packs/questions/assignments/sessions).
- *Note:* `apps/api/test/rbac-and-play.e2e-spec.ts` was updated for the 3-role RBAC + `child-settings` + `forceRestart`, and typechecks cleanly, but has not yet been re-executed against the isolated `:5433` test Postgres container after the `ADR-016` refactor.

## Decisions / Gotchas
- `UserRole.PARENT`, `ParentChildLink`, `ChildJoinPage`, and Child-Mode PIN lock are completely removed (`ADR-016`).
- Database is intentionally blank (`0` classes, `0` lectures) so Long can demo onboarding from scratch; do **not** run `seed:dev` or `seed:questions` unless asked.
- `docs/user-guides/` (created prior to `ADR-016`) still mentions `PARENT` and join-code login and has not been updated yet.

## Next AI Starting Point
1. Read `AGENTS.md`, `docs/PROGRESS.md`, and `docs/DECISIONS.md` (`ADR-016`).
2. Start from Long's upcoming instructions for the **Teacher** (`/dashboard/journey`, `/dashboard/questions`) and **Admin** (`/dashboard/admin`) portals (and remember to run `npm --workspace @webchotreem/api run test:e2e` on `docker-compose.test.yml` `:5433` when verifying backend changes).
3. Update `docs/user-guides/` once Teacher & Admin flows are finalized.
