# Plan: Reset Progress for One Child in One Game

- **Date:** 2026-12-19
- **Status:** Draft — waiting for Long's approval
- **Owner:** Codex
- **Branch:** `feat/child-game-progress-reset`

## 1. Goal & Scope

Let a child reset all visible stars and progress for one selected game from the child Play Hub. The reset is scoped to the authenticated child and selected game assignment; classmates are unaffected. Existing play sessions and question attempts remain available for research history and teacher analytics. Child-facing progress for that game, including `/play/journey`, starts from zero after reset.

Out of scope: resetting a whole class, deleting telemetry, changing teacher/admin analytics, or changing the existing replay action that preserves history.

## 2. Design Proposal

- Reuse the approved Play Hub visual language: `--bg-canvas` `#FDFBF5`, white card surface, `--primary` `#1D7A5F`, amber star accents, Be Vietnam Pro / Nunito, and existing rounded tactile controls.
- Keep the current full-width green Play/Resume action. Add a secondary outlined “Chơi lại” action beneath it, with a reset icon and a minimum 48px hit area.
- On activation, show a reassuring confirmation dialog titled “Chơi lại từ đầu?” with copy that this child's stars/progress reset for the selected game while learning history is retained; actions “Để sau” and “Chơi lại”. Confirming resets progress and launches a fresh run from question one.
- Stitch proposal: project `6691488799680761374`, screen `f726fd4407f445a7beff175301ed301f` (“Vườn Quyền Của Bé - Trang Chủ (Chơi lại & Xác nhận)”).

## 3. Technical Approach

- Add a per-child, per-assignment reset checkpoint in the database. Reset the checkpoint and close any current in-progress play session atomically; do not delete sessions or attempts.
- Scope the reset endpoint to `UserRole.CHILD`, derive child identity from the authenticated actor, and verify access to the active assignment.
- Calculate Play Hub stars and Child Journey progress from sessions newer than that child's checkpoint. Teacher analytics and leaderboard history continue to use the full session history.
- After confirmation, refresh progress and launch the game in a fresh session. Show accessible confirmation, loading, success, and error states.

## 4. Task Breakdown

- [ ] `tasks/008-child-game-progress-reset.md`

## 5. Verification Plan

- `npm run verify`
- `npm run build`
- `npm run test:e2e` against the isolated test database on port `5433`
- Browser QA at `1440px` and `390px`: reset one child's selected game; verify that sibling/classmate progress is unchanged, the selected child's Hub/Journey progress becomes zero, and historical teacher analytics remain present.
