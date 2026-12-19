# Task 006: Phase 4 Dashboards, Question Bank Media Upload & Bulk Import
- **Status:** done
- **Phase:** 4 (Dashboards, Question Import & Research Export)
- **Branch:** `feat/phase-1-2-stitch-and-backend`

## Objective
Complete all Phase 4 Admin, Teacher, and Parent management interfaces: Question Bank CRUD + Direct S3 Presigned PUT image/audio upload + Excel (`.xlsx`)/CSV/JSON bulk import with row validation, Classroom creation + Parent–Child linking, Game assignment modal, Class/Child filters in Journey Log, and real server-backed "Bật Góc của bé" child-picker modal.

## Acceptance Criteria
- [x] `/dashboard/questions` allows `ADMIN` and `TEACHER` to create packs, add/edit questions, upload images/audio via `POST /storage/presign-upload` → direct `PUT` to S3/R2, and bulk-import `.xlsx`/`.csv`/`.json` with line-by-line error validation.
- [x] `/dashboard/admin` supports creating accounts (4 roles), creating classrooms (`join_code`), linking Parent–Child, and toggling user active status in a spacious 2-column layout.
- [x] `/dashboard/journey` supports Class & Child filtering, Teacher/Admin game assignment (`POST /games/assignments`), Anonymized NCKH CSV export, and real server-backed Adult "Bật Góc của bé" Child Mode lock (`POST /auth/child-mode/enter`).
- [x] Vitest unit tests (`telemetry-queue.spec.ts`, `question-import.spec.ts`, `QuizModal.spec.tsx`, `audio-manager.spec.ts`, `game-registry.spec.ts`) and live Browser QA pass 100% on Desktop (`1440px`) and Mobile (`390px`).
