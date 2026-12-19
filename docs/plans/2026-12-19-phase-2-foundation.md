# Plan: Phase 2 — Foundation, Docker, CI/CD, DB/Seed, RBAC & Web Shell
- **Phase:** 2
- **Status:** Audited — Ready for Long's Approval
- **Owner:** AI (to be executed on feature branch `feat/phase-2-foundation`)
- **Prerequisite:** Long approves Phase 1 Stitch Design (`docs/design/DESIGN.md`) and this plan.

## 1. Goal & Scope
Dựng toàn bộ nền tảng kỹ thuật chuẩn chỉnh, nghiêm ngặt cho **WebChoTreEm**: chạy sạch trên **Docker Compose**, có **GitHub Actions CI DAG đầy đủ**, **Database PostgreSQL + Prisma 6 + S3/MinIO (Presigned URLs)**, **Backend NestJS phân quyền 4 vai trò (Admin-only provisioning + Child-Mode Lock + Rate Limit + Refresh Rotation)**, **Mock & RBAC Matrix Tests**, **Frontend React/Vite PWA Shell** bám sát Stitch `DESIGN.md`, và **bộ 90 câu hỏi chuẩn hóa** kèm bảng rà soát đáp án.

**In Scope:**
- Monorepo (`apps/web`, `apps/api`, `packages/shared-types`), pin **Node 22 LTS + pnpm 9 (via corepack)**, `.gitignore`, `.env.example`, ESLint, Prettier, strict TypeScript, root `pnpm verify`.
- `docker-compose.yml` (`postgres`, `minio`, `minio-init`, `api`, `web`) + `docker-compose.test.yml`.
- GitHub Actions CI DAG (`.github/workflows/ci.yml`):
  - Job 1: `lint-format-typecheck`
  - Job 2a: `api-test` (Postgres 16 + MinIO service containers)
  - Job 2b: `web-test` (Vitest + MSW + Audio mocks)
  - Job 3a: `e2e-playwright` (Desktop `1280x800` + Mobile `390x844`, upload HTML report on failure)
  - Job 3b: `docker-build` (multi-stage Dockerfile build check cho `api` & `web`)
- Prisma 6 Schema (`DATABASE_URL` + `DIRECT_URL`), Migrations, và 3 script tách bạch:
  - `bootstrap:admin` (idempotent, đọc env, an toàn cho Production)
  - `seed:questions` (nạp 3 games + 3 question packs + 90 câu chuẩn hóa + tạo `docs/content/90-questions-answer-review.md` để Long xác nhận đáp án Trò 1 & 3)
  - `seed:dev` (khóa `NODE_ENV !== 'production'`, nạp tài khoản mẫu 4 vai trò + lớp + liên kết)
- Backend API Modules + Tests:
  - `auth`: Adult Login, Child Join (`join_code` + `display_name`/Avatar + PIN), Adult "Góc của bé" lock (`is_child_mode_locked` + `exit_pin_hash`), Refresh Token Rotation (`refresh_tokens`), `@nestjs/throttler` rate limiting.
  - `admin`: CRUD User (`TEACHER`/`PARENT`/`CHILD`), Classes (`join_code`), Enroll Child, Parent–Child Links (Admin-only guard).
  - `storage`: `@aws-sdk/client-s3` adapter + Presigned PUT URL (validate MIME + file size).
  - `health`: `GET /health` kiểm tra Postgres connectivity.
  - **Tests:** Jest unit tests (mock S3 via `aws-sdk-client-mock`) + Supertest Integration tests đối chiếu **100% ma trận phân quyền 4 vai trò**, rate limit, Child Mode lock/exit, và validation 90 câu hỏi.
- Frontend PWA Responsive Shell (áp dụng token từ Stitch `docs/design/DESIGN.md`):
  - Routes `/login`, `/play/join`, `/play` (shell), `/dashboard` (role-guarded shell).
  - Setup Vitest + Testing Library + MSW + AudioContext/SpeechSynthesis mocks.
  - Setup Playwright E2E smoke test trên Desktop (`1280x800`) và Mobile (`390x844`).

**Out of Scope:**
- 3 trò chơi tương tác chi tiết & `QuizEngine` đầy đủ → **Phase 3**.
- UI Dashboard quản trị đầy đủ, import Excel/CSV/JSON UI, xuất báo cáo NCKH → **Phase 4**.

## 2. Task Breakdown (to be created under `tasks/` after approval)
- [ ] `tasks/002-monorepo-docker-ci.md` — Monorepo (Node 22 LTS / pnpm 9), ESLint/Prettier/TS strict, Docker Compose (`dev` & `test`), GitHub Actions CI DAG.
- [ ] `tasks/003-db-schema-seed-90q.md` — Prisma 6 schema, migrations, `bootstrap:admin`, `seed:questions` (90 câu + `90-questions-answer-review.md`), `seed:dev`, schema validation tests.
- [ ] `tasks/004-auth-admin-rbac-storage.md` — NestJS Auth (Bearer + Refresh Rotation + Child Join + Child-Mode Lock + Throttler), Admin Provisioning, S3 Presigned Storage + 100% RBAC Matrix & S3 Mock/MinIO Tests.
- [ ] `tasks/005-web-pwa-auth-shell.md` — React/Vite + Tailwind (Stitch tokens) + PWA, Responsive Adult Login & Child Join UI, Vitest + MSW/Audio mocks + Playwright Desktop & Mobile smoke E2E.

## 3. Verification Plan (Strict Quality Gates)
- `docker compose up -d --build` khởi động sạch 4 service chính (`postgres`, `minio`, `api`, `web`); `GET /health` trả `200 OK`.
- `pnpm verify` (`lint`, `format:check`, `typecheck`) pass 0 errors.
- `pnpm --filter api test` & `test:e2e` pass 100% ma trận RBAC 4 vai trò, Child-Mode lock/exit, rate limit, S3 mock & MinIO integration, và 90-question integrity test.
- `pnpm --filter web test` pass Vitest với MSW & Audio mocks.
- Playwright smoke E2E pass trên cả Desktop (`1280x800`) và Mobile (`390x844`).
- Long xác nhận bảng đáp án `docs/content/90-questions-answer-review.md` cho Trò 1 & Trò 3.
