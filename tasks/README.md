# Tasks (`tasks/`)

Granular, verifiable units of work. Any AI picking up a task should check its `Status`, `Dependencies`, and `Acceptance Criteria`.

## Naming Convention
`NNN-<short-slug>.md` (e.g., `001-phase1-system-design.md`, `002-scaffold-frontend.md`)

## Status Values
- `todo` — Ready or waiting on dependencies
- `in-progress` — Currently being worked on (note which AI/branch)
- `blocked` — Waiting on user decision or external dependency
- `done` — All acceptance criteria verified and handoff log written

## Task Template
```markdown
# Task NNN: <Title>
- **Status:** todo | in-progress | blocked | done
- **Phase:** <N>
- **Branch:** `feat/<slug>` (or `docs/<slug>`)
- **Dependencies:** None | `tasks/XXX-...`

## Objective
Clear description of what this task delivers.

## Acceptance Criteria
- [ ] Criterion 1
- [ ] Criterion 2

## Verification
Exact command(s) or manual checks to confirm completion.
```
