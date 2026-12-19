# Phase & Feature Plans (`docs/plans/`)

Every phase or major feature **must** have a plan file here before implementation begins, and the plan must be approved by Long.

## Naming Convention
`YYYY-MM-DD-phase-<N>-<short-name>.md` (e.g., `2026-12-19-phase-1-mvp.md`)

## Plan Template
```markdown
# Plan: <Title>
- **Phase:** <N>
- **Status:** Draft | Approved | Completed
- **Owner (AI/Human):** <Name>
- **Branch:** `feat/<short-name>`

## 1. Goal & Scope
What is included in this phase, and explicitly what is **out of scope**.

## 2. Technical Approach
Files/modules to create or modify, data structures, and key flows.

## 3. Task Breakdown
- [ ] `tasks/XXX-...`

## 4. Verification Plan
Exact commands (tests, lint, build) and manual checks required before merging.
```
