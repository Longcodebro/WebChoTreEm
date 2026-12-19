# Task 002: Monorepo, Docker Compose & GitHub Actions CI
- **Status:** done
- **Phase:** 2
- **Branch:** `feat/phase-1-2-stitch-and-backend`
- **Dependencies:** `tasks/001-phase1-system-design.md`

## Objective
Scaffold the monorepo (`packages/shared-types`, `apps/api`), strict TypeScript + ESLint + Prettier configs, Docker Compose (`postgres`, `s3` via `rustfs/rustfs`, `api`) pinned to **Node 22 LTS**, `.gitignore`, `.env.example`, and `.github/workflows/ci.yml`.

## Acceptance Criteria
- [x] Root `package.json` workspaces, `.gitignore`, `.env.example`, `tsconfig.base.json`, ESLint + Prettier configs created.
- [x] `docker-compose.yml` (`postgres`, `s3`, `api`) and `apps/api/Dockerfile` (Node 22 LTS) boot cleanly (`vuonquyen-api (healthy)` on `:4000`).
- [x] `.github/workflows/ci.yml` configured with staged DAG (`lint-typecheck` → `api-tests` → `docker-build`).
- [x] `npm run verify` (`lint`, `format:check`, `typecheck`, unit tests) passes with 0 errors.
