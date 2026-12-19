# Task 003: Prisma 6 Database Schema, 90-Question Seed & Review Sheet
- **Status:** done
- **Phase:** 2
- **Branch:** `feat/phase-1-2-stitch-and-backend`
- **Dependencies:** `tasks/002-monorepo-docker-ci.md`

## Objective
Implement the complete Prisma 6 schema (PostgreSQL 16 + Neon `DIRECT_URL` ready), database sync, `bootstrap:admin` CLI, `seed:questions` (all 90 questions parsed & normalized from `Document/ND 3 TC chăm sóc, vui chơi, bảo vệ.docx` + 7 garden game templates: 3 active + 4 upcoming), `seed:dev` (demo 4 roles), and generate `docs/content/90-questions-answer-review.md` for Long's 1-pass verification.

## Acceptance Criteria
- [x] `apps/api/prisma/schema.prisma` includes all audited tables (`users` + `exit_pin_hash`, `refresh_tokens`, `child_profiles` + `display_name`/`student_code`, `parent_child_links`, `classes`, `question_packs`, `questions`, `games`, `game_assignments`, `play_sessions`, `question_attempts` + `client_attempt_id`).
- [x] Schema applied cleanly against Docker PostgreSQL 16.
- [x] `seed:questions` seeds 3 active games + 4 upcoming game slots + 3 packs + 90 validated questions.
- [x] `docs/content/90-questions-answer-review.md` lists all 90 questions & answer keys clearly for Long's review.
- [x] Automated test (`questions-seed.spec.ts`) verifies all 90 questions have valid prompt, 3 options (A/B/C), and valid `correctKey`.
