# Handoff Log: Strict Admin vs Teacher Governance Split & Unified Sticky Left Sidebar (`ADR-014`)
- **Date:** 2026-12-19
- **Agent / Model:** Antigravity
- **Phase / Task:** Post-QA Product Refinement (`ADR-014`)

## Summary of Changes
1. **Strict Backend RBAC Separation (`apps/api`):**
   - `GamesController` / `GamesService` / `games.dto.ts`: Added `POST /games` & `PATCH /games/:id` (`@Roles(ADMIN)`) for global Game Template management; restricted `/games/assignments` (`GET/POST/PATCH/DELETE`) strictly to `@Roles(TEACHER)` with per-class auto-deactivation of replaced active assignments.
   - `QuestionsController` / `QuestionsService`: Restricted strictly to `@Roles(TEACHER)`; added `POST /questions/packs/:packId/clone` so Teachers can 1-click clone shared starter packs into editable per-class packs; returned `canEdit` flag.
   - `StorageController`: Restricted `POST /storage/presign-upload` strictly to `@Roles(TEACHER)`.
   - `AnalyticsController` / `AnalyticsService`: Restricted `GET /analytics/journey` to `@Roles(TEACHER, PARENT)` and `GET /analytics/export.csv` strictly to `@Roles(TEACHER)`.
   - `AuthController` / `AuthService`: Restricted `POST /auth/child-mode/enter` strictly to `@Roles(TEACHER, PARENT)`.
   - Expanded `apps/api/test/rbac-and-play.e2e-spec.ts` to assert `ADMIN` receives `403 Forbidden` on lessons/questions/assignments/analytics/child-mode, `ADMIN` can manage `/games`, `TEACHER` is blocked from `/games` mutations, and `TEACHER` can clone shared packs.
2. **Unified Sticky Left Sidebar (`apps/web/src/components/AdultSidebarLayout.tsx`):**
   - Created shared `AdultSidebarLayout` (`lg:sticky lg:top-0 lg:h-screen` on Desktop; sticky compact top bar on Mobile) and applied across:
     - `AdminPortalPage`: 2 focused tabs (`Tài khoản & Lớp`, `Quản lý Trò chơi`); zero links to Question Bank, Journey stats, or Child Join screen (Admin tests child gameplay by creating a test child account).
     - `ChildJoinPage` & `AdultLoginPage`: Neutralized wording (`Đăng nhập`, `Đăng nhập tài khoản`, `Vào lớp học bằng Mã lớp`) without "người lớn / trẻ con" labels.
     - `JourneyLogPage`: Teacher sidebar (`Thống kê & Tiến độ`, `Trò chơi theo lớp`, `Kho câu hỏi & Import`, pinned `Bật Góc của bé`); Parent sidebar (`Tiến độ của con`, `Câu con hay nhầm`, pinned `Bật Góc của bé`); kept child filter permanently visible even for empty classes and removed unused `Ẩn danh` toggle.
     - `QuestionBankPage`: Same Teacher sticky sidebar, uniform equal-width 3-column pack card grid, in-pack search bar + uniform action buttons (`Import Excel/CSV`, `Thêm câu hỏi`, or 1-click `Tạo bản riêng để chỉnh sửa cho lớp`), and balanced 3-column A/B/C answer cards per question with preview audio button.
   - Updated `apps/web/src/App.tsx` route guards (`/dashboard/questions` = `TEACHER` only; `/dashboard/journey` = `TEACHER | PARENT` only).

## Verification & Checks Run
- `npm run format:write && npm run verify && npm run build` — **PASS** (100% lint, format, typecheck, 3+5+11 unit tests, Vite PWA build).
- Isolated E2E (`docker-compose.test.yml` port `5433`) — **PASS 5/5** (including all new Admin vs Teacher boundary assertions).
- Docker API rebuild & live Playwright QA (`Admin`, `Teacher`, `Parent` portals + scroll stickiness check) — **PASS**.
