# Task 008: Reset One Child's Progress in One Game

- **Status:** blocked — awaiting approval of `docs/plans/2026-12-19-child-game-progress-reset.md`
- **Phase:** UX+ follow-up
- **Branch:** `feat/child-game-progress-reset`
- **Dependencies:** Long's approval of the plan and Stitch proposal

## Objective

Add a “Chơi lại” action for the authenticated child. After confirmation, clear visible stars/progress for the selected game and launch a fresh run, without affecting other children or deleting research history.

## Acceptance Criteria

- [ ] The child Play Hub shows an accessible “Chơi lại” action for each game with prior progress.
- [ ] Pressing “Chơi lại” opens a confirmation dialog explaining that only this child's selected game progress resets and learning history remains saved.
- [ ] Confirming resets the selected game and launches a fresh session from question one; cancelling changes nothing.
- [ ] Reset is scoped to the authenticated child and selected assignment; another child in the same class is unchanged.
- [ ] The child's Play Hub and `/play/journey` show zero progress for that game after reset.
- [ ] Sessions and question attempts remain intact for teacher analytics and research exports.
- [ ] Relevant API and UI tests pass; manual QA passes at desktop `1440px` and mobile `390px`.

## Verification

- `npm run verify`
- `npm run build`
- `npm run test:e2e` against isolated test Postgres on port `5433`
- Browser QA at `1440px` and `390px`
