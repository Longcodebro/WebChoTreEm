# Project Progress — WebChoTreEm

> **Last Updated:** 2026-12-19  
> **Current Branch:** `feat/phase-1-2-stitch-and-backend`  
> **Current Status:** **ALL PHASES (0–5) COMPLETED & VERIFIED** — Ready for Long's review, Git commit/push, and cloud deployment using `docs/deploy/CLOUD_DEPLOY_GUIDE.md`.

---

## Phase Roadmap

| Phase | Name | Status | Plan / Artifact | Notes |
| :--- | :--- | :--- | :--- | :--- |
| 0 | AI Harness & Repo Structure | ✅ Done | `AGENTS.md`, `docs/`, `tasks/` | Single Source of Truth + `.agents/rules/frontend-ui-standards.md` active |
| 1 | Stitch UI/UX Design Blueprint & Hand-Painted Assets | ✅ Done | [docs/design/DESIGN.md](design/DESIGN.md) | Clean Stitch blueprint + 17 watercolor WebP/PNG game assets |
| 2 (BE) | Backend Foundation, Docker, CI, DB/90Q & RBAC Tests | ✅ Done | [tasks/002](../tasks/002-monorepo-docker-ci.md) → [004](../tasks/004-auth-admin-rbac-storage.md) | 27 NestJS routes, `pg_advisory_xact_lock`, 5/5 real-Postgres E2E PASS, Docker API `:4000/health` OK |
| 2–3 (FE) | Frontend PWA Shell, Offline Queue, Audio & 3 Pre-Reader Games | ✅ Done | [tasks/005](../tasks/005-web-pwa-auth-shell.md) | `ADR-012` minimal text/numbers UX, `TelemetryQueue`, Pointer Drag-Drop + Tap, 10/10 Vitest PASS, Browser QA PASS (`1440px` & `390px`) |
| 4 | Admin/Teacher/Parent Dashboards, Question Bank S3 Upload & Excel/CSV Import | ✅ Done | [tasks/006](../tasks/006-phase-4-dashboards-import.md) | `/dashboard/admin`, `/dashboard/questions`, `/dashboard/journey` + Server-backed Child Mode lock/unlock verified live |
| 5 | Production Cloud Setup (Vercel / Render / Neon / Cloudflare R2) | ✅ Done | [tasks/007](../tasks/007-phase-5-cloud-deploy.md) | `apps/web/vercel.json`, `render.yaml`, `docs/deploy/r2-cors.json`, `docs/deploy/CLOUD_DEPLOY_GUIDE.md` |
| QA+ | 3–6yo Pre-Reader UX Overhaul & System Hardening | ✅ Done | [plan](plans/2026-12-19-qa-hardening-and-3-6yo-ux.md) | Sequential auto-read + highlight, whole-card pictograms, 8 animal avatars + `ICON_SEQ` PIN, S3 presign/CORS/CRC32 fix (live PUT/GET 200), Analytics & Admin/QuestionBank upgrades, `0` touch-target violations (`1440px` & `390px`), `0` console 404s |
| RBAC+ | Strict Admin vs Teacher Split & Sticky Sidebar (`ADR-014`) | ✅ Done | [log](logs/2026-12-19-rbac-split-and-sticky-sidebar.md) | Admin = Accounts/Classes + Game Catalog only (403 on lessons/questions/stats); Teacher = Per-class games, question packs (with 1-click clone), stats & CSV; unified sticky left sidebar for Admin/Teacher/Parent |
| EDU+ | Unified Teacher Games/Questions, Cloning, Lifecycle & Leaderboard (`ADR-015`) | ✅ Done | [log](logs/2026-12-19-unified-teacher-games-leaderboard.md) | Removed Teacher Child Mode (Parent-only); consolidated class game CRUD + inline question bank into `Trò chơi & Câu hỏi` (duplicate, custom title, S3 cover upload, short timer, Hide/Archive/Restore/Delete); added Achievement Score & Gold/Silver/Bronze Leaderboard (`Thống kê & Thành tích`) with mobile card view & empty-class handling; 6/6 E2E + full 4-role Desktop/Mobile Playwright QA PASS |
| UI+ | Long-Name Resilience, Scale Pagination & Teacher Master–Detail Layout | ✅ Done | [log](logs/2026-12-19-ui-scale-master-detail-stress-qa.md) | Shared `PaginationBar`, Admin 3-tab layout (`Tài khoản`, `Lớp học`, `Trò chơi`) + `table-fixed` + `+N` link pills + mobile cards, Teacher Master–Detail 2-column workspace (`Trò chơi & Câu hỏi`) + mobile 2-step detail view, Leaderboard & Progress search/pagination, Child `PlayHub` (6/page `≥56px`) & `ChildJoin` (9/page) visual pagination; verified with extreme stress-test (`13` classes, `14` kids, `13` games, 55+ char names, Desktop `1440px` & Mobile `390px`) |

---

## Exact Next Step (For Long / Next Session)
1. Review live app locally at `http://localhost:5173` (API Swagger `http://localhost:4000/docs`) and verify the 90-question answer review sheet in `docs/content/90-questions-answer-review.md`.
2. Verify your **GitHub SSH alias** before committing and pushing `feat/phase-1-2-stitch-and-backend` to GitHub.
3. Follow `docs/deploy/CLOUD_DEPLOY_GUIDE.md` when ready to deploy to Neon + Cloudflare R2 + Render + Vercel.
