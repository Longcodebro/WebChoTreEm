# Handoff Log — Unified Teacher Games & Questions Workspace, Timed Competitions & Achievement Leaderboard (ADR-015)

- **Date:** 2026-12-19
- **Branch:** `feat/phase-1-2-stitch-and-backend`
- **Scope:** Implement Long's workflow refinement (`ADR-015`) and run full automated + live multi-child visual QA across all 4 roles (`ADMIN`, `TEACHER`, `PARENT`, `CHILD`) on Desktop (`1440×900`) & Mobile (`390×844`).

## 1. What Was Done
1. **Removed Teacher → Child Mode (`Parent`-only):**
   - Restricted `POST /auth/child-mode/enter` to `@Roles(UserRole.PARENT)` in `apps/api/src/auth/auth.controller.ts` and `AuthService.assertAdultCanLaunchChild` in `apps/api/src/auth/auth.service.ts`.
   - Removed `"Bật Góc của bé"` (`primaryAction`) from Teacher's `AdultSidebarLayout` in `JourneyLogPage.tsx` and `QuestionBankPage.tsx` (kept strictly for `PARENT`).
2. **Clonable, Customizable, Timed Class Games & Full Lifecycle (`ACTIVE | HIDDEN | ARCHIVED | DELETE`):**
   - Added `enum AssignmentStatus` + `customTitle`, `customCoverUrl`, `timeLimitSeconds`, `status` on `GameAssignment` in `apps/api/prisma/schema.prisma` (synced cleanly to local Postgres via `prisma db push`).
   - Updated `apps/api/src/games/dto/games.dto.ts`, `games.controller.ts`, and `games.service.ts`:
     - Allow multiple concurrent active games per class sharing the same core `Game` template.
     - Auto-create an editable `QuestionPack` when creating a game without selecting an existing pack.
     - Added `POST /games/assignments/:id/duplicate` (clones assignment + pack + all questions; accepts optional `customTitle`, `classId`, `timeLimitSeconds`), `POST /games/assignments/:id/detach-pack`, and `DELETE /games/assignments/:id`.
     - Updated `GET /games/my-play-hub` to render each `ACTIVE` class assignment as its own playable card with `customTitle`, `customCoverUrl`, and `timeLimitSeconds`.
   - Rebuilt `apps/web/src/pages/QuestionBankPage.tsx` into the unified **`Trò chơi & Câu hỏi của lớp`** workspace:
     - Teacher sidebar reduced to 2 clean tabs (`Thống kê & Thành tích` and `Trò chơi & Câu hỏi`).
     - Status filter tabs (`Đang mở`, `Đang ẩn`, `Lưu trữ`, `Tất cả`), class filter, `+ Tạo trò chơi mới` modal (custom name, S3 cover image upload, short competition timer presets `2/3/5/10 phút`, pack selector).
     - Uniform 3-column game card grid with 5 clearly labeled tactile action buttons (`Sửa`, `Nhân bản`, `Ẩn/Hiện`, `Lưu trữ/Mở lại`, `Xóa`).
     - Inline selected-game Question Manager below with 1-click pack unlock (`detach-pack`), Add/Edit/Delete questions, S3 image/audio upload, Excel/CSV/JSON import, and 3-column A/B/C answer cards.
3. **Child Timed Competition Gameplay:**
   - Updated `apps/web/src/pages/PlayHubPage.tsx` to display custom titles, Teacher-uploaded S3 cover photos, and competition timer badges.
   - Updated `apps/web/src/pages/GamePlayPage.tsx` with a live `MM:SS` countdown badge and gentle time-up summary overlay when time expires.
4. **Achievement Score & Competition Leaderboard + Empty-Class Fix:**
   - Updated `apps/api/src/analytics/analytics.controller.ts` and `analytics.service.ts`:
     - Added optional `assignmentId` filter to `GET /analytics/journey` and `GET /analytics/export.csv`.
     - Computed ranked `leaderboard` (`totalScore = firstTryCorrect * 10 + retryCorrect * 5 + completedGames * 20`, tie-broken by `firstTryAccuracyPct DESC`, `avgResponseTimeMs ASC`) with `GOLD | SILVER | BRONZE | STAR` badges.
     - Fixed empty-class garden progress for `TEACHER` so classes with 0 games show clean empty state instead of falling back to global game templates.
   - Updated `apps/web/src/pages/JourneyLogPage.tsx`:
     - Removed `"Trò chơi theo lớp"` tab, removed `"Ẩn danh"`, kept child & game filter dropdowns visible and aligned even on empty classes.
     - Added **Bảng xếp hạng thành tích & khen thưởng** with 6-column table on Desktop (`md:block`) and stacked mobile achievement cards (`md:hidden`) requiring zero horizontal scroll.

## 2. Files Changed
- `apps/api/prisma/schema.prisma`
- `apps/api/src/auth/auth.controller.ts`
- `apps/api/src/auth/auth.service.ts`
- `apps/api/src/games/dto/games.dto.ts`
- `apps/api/src/games/games.controller.ts`
- `apps/api/src/games/games.service.ts`
- `apps/api/src/analytics/analytics.controller.ts`
- `apps/api/src/analytics/analytics.service.ts`
- `apps/api/test/rbac-and-play.e2e-spec.ts`
- `apps/web/src/pages/QuestionBankPage.tsx`
- `apps/web/src/pages/JourneyLogPage.tsx`
- `apps/web/src/pages/PlayHubPage.tsx`
- `apps/web/src/pages/GamePlayPage.tsx`
- `docs/DECISIONS.md`, `docs/PROGRESS.md`, `docs/logs/2026-12-19-unified-teacher-games-leaderboard.md`

## 3. Verification & Test Results
- `npm run format:write && npm run verify && npm run build`: **PASS** (`shared-types` 3/3 tests, `api` 5/5 tests, `web` 11/11 Vitest tests, TypeScript, ESLint, Prettier, Nest & Vite PWA build).
- Isolated E2E (`docker-compose.test.yml` port `5433`, `npm --workspace @webchotreem/api run test:e2e`): **6/6 PASS** (including Teacher blocked `403` on `/auth/child-mode/enter`, game duplicate/rename/timer/hide/archive/delete, and Leaderboard score/rank computation).
- Docker API (`docker compose up -d --build api`): Rebuilt cleanly, `GET http://localhost:4000/health` returns `{"status":"ok","database":"connected"}`.
- Deep Live Playwright QA (real Chrome against `http://localhost:5173` + `http://localhost:4000` + RustFS S3 `:9000`): **100% PASS** with 4 simulated competing children (`50đ Vàng`, `45đ Bạc`, `20đ Đồng`, `5đ Chăm ngoan`), real S3 PNG cover upload (`PUT 200` + `GET 200` + `naturalWidth > 0`), UI Duplicate → Hide → Archive → Delete, Empty Class (`Lớp Trống QA`), Child PlayHub & `03:00` countdown gameplay, Parent portal, Admin portal, `0` console/page/network errors, `0` horizontal overflow on both `1440×900` & `390×844`; all temporary QA rows cleaned up afterwards and dev DB verified clean.

## 4. Next AI / User Starting Point
- Review live app locally at `http://localhost:5173`.
- Verify GitHub SSH alias before committing and pushing `feat/phase-1-2-stitch-and-backend`.
- Follow `docs/deploy/CLOUD_DEPLOY_GUIDE.md` for cloud deployment.
