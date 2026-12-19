# Session & Handoff Logs (`docs/logs/`)

Whenever an AI finishes a work session, completes a milestone, or hands off to another AI, it **must** add a log file here so the next AI has zero context loss.

## Naming Convention
`YYYY-MM-DD-<short-topic>.md` (e.g., `2026-12-20-quiz-engine-mvp.md`)

## Log Template
```markdown
# Handoff Log: <Topic>
- **Date:** YYYY-MM-DD
- **Agent / Model:** <e.g., Antigravity / Claude Code / Codex>
- **Phase / Task:** <e.g., Phase 2 / tasks/003-quiz-engine.md>

## Summary of Changes
- ...

## Files Created / Modified
- `path/to/file` — brief description

## Verification & Checks Run
- `<command>` — PASS/FAIL (exact scope & notes)

## Decisions / Gotchas
- ...

## Next AI Starting Point
1. ...
```
