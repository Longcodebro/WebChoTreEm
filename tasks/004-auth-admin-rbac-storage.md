# Task 004: NestJS Backend Modules (Auth, RBAC, Admin, Classes, Questions, Games, Analytics, Storage) + Full Tests
- **Status:** done
- **Phase:** 2
- **Branch:** `feat/phase-1-2-stitch-and-backend`
- **Dependencies:** `tasks/003-db-schema-seed-90q.md`

## Objective
Build the production-grade NestJS API covering all 4 roles (`ADMIN`, `TEACHER`, `PARENT`, `CHILD`), Admin-only account provisioning, Child login (`join_code` + Avatar/PIN), server-backed Adult "Góc của bé" lock/exit, S3/RustFS Presigned Upload URLs, Question/Assignment CRUD + bulk JSON/CSV import, resumable `play_sessions` + idempotent `question_attempts`, and anonymized/named CSV research export — verified by unit tests (mocked S3) and integration tests against real Postgres covering the full 4-role RBAC matrix.

## Acceptance Criteria
- [x] Zero public signup endpoints; only `ADMIN` can create users, classes, enrollments, and parent-child links.
- [x] Auth supports Adult login, Bearer Access JWT + Refresh Token rotation (`refresh_tokens`), Child login via `join_code` + `display_name`/Avatar + PIN, server-backed Child Mode lock/exit (`exit_pin_hash`), and `@nestjs/throttler` rate limiting.
- [x] S3 storage service issues validated Presigned PUT URLs (MIME + size checks); unit tested with `aws-sdk-client-mock`.
- [x] Play/Analytics API supports resumable sessions, idempotent `clientAttemptId` attempts, first-try accuracy stats, and CSV export (`anonymize=true|false`).
- [x] `GET /health` checks Postgres connectivity (`200 OK`); Swagger docs available at `/docs` (`200 OK`).
- [x] Unit + Integration tests (Jest + Supertest + Postgres) pass 100%, including full 4-role RBAC denial checks.
