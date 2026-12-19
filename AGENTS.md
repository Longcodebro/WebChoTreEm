# AGENTS.md — WebChoTreEm AI Harness

> **Single Source of Truth** for all AI agents (Antigravity, Claude Code, Codex, Gemini CLI, Cursor, etc.) working on **WebChoTreEm** across any phase.

## 1. Project Overview
- **Name:** WebChoTreEm
- **Goal:** Làm web giúp trẻ trả lời các câu hỏi bằng các trò chơi (Interactive educational web games where children answer questions through play).
- **Current State:** Check `docs/PROGRESS.md` before doing anything.

---

## 2. Start-of-Session Protocol (Mandatory for Every AI)
Before proposing changes, writing code, or answering architectural questions, **read in order**:
1. `AGENTS.md` (this file)
2. `docs/PROGRESS.md` (current phase, what is done, what is next, active blockers)
3. `docs/DECISIONS.md` (settled architectural/product decisions — do NOT reverse without user approval)
4. `docs/ARCHITECTURE.md` (current system design & boundaries)
5. The active plan in `docs/plans/` and active task(s) in `tasks/`
6. The latest 1–2 handoff logs in `docs/logs/`

If anything in `docs/PROGRESS.md` conflicts with the actual codebase/git state, **trust the actual code/git**, report the discrepancy, and update `docs/PROGRESS.md`.

---

## 3. Project Workflow & Approval Gates
1. **Design First:** Do NOT write application code until the system design (`docs/ARCHITECTURE.md`) and scope for the current phase are approved by the user (Long).
2. **Plan Before Coding:** Each phase/feature must have a plan in `docs/plans/YYYY-MM-DD-<slug>.md` approved by Long before implementation begins.
3. **Scope Control:** Keep scope tight and playable/verifiable per phase. Avoid over-engineering.
4. **Task-Driven Execution:** Work from concrete tasks in `tasks/` with explicit acceptance criteria.

---

## 4. Coding & Git Conventions
- **Identifiers:** Variables, functions, classes, types, and file names in **English** (following the chosen language/framework's standard casing).
- **Comments:** Write code comments in **Vietnamese**, concise, explaining **why** (intent, edge cases, non-obvious constraints) rather than repeating what the code does.
- **Modularity:** Keep functions short, modules small, and responsibilities single-purpose. Avoid duplicating logic.
- **Frontend UI/UX Standards:** Follow `.agents/rules/frontend-ui-standards.md` and workspace skills in `.agents/skills/` (`frontend-design`, `ui-ux-pro-max`, `web-design-guidelines`, `react-best-practices`). Always propose design tokens/layout before coding UI, use `lucide-react` icons + semantic tokens, cover Loading/Empty/Error states, and visually verify on Desktop (`1440px`) & Mobile (`390px`).
- **Git Branches:** Create a dedicated feature branch per feature/phase (e.g., `feat/quiz-engine`), merge into `main` when verified.
- **Git Commits:** Use **Conventional Commits** in English (`feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`).
- **GitHub SSH:** Long manages two GitHub accounts via SSH aliases — remind Long to verify the right SSH alias/account before pushing to remote.

---

## 5. Verification & Definition of Done (DoD)
A task or phase is NOT done until:
- [ ] All acceptance criteria in the corresponding `tasks/*.md` file are met.
- [ ] Relevant automated tests, typechecks, and linters pass (command output observed after final edit).
- [ ] Manual/UI behavior is verified when applicable (especially child-friendly UX, responsiveness, audio/visual feedback).
- [ ] No secrets, API keys, or temporary scratch files are left in the repo.
- [ ] Handoff documentation is updated (Section 6).

---

## 6. End-of-Session / AI Handoff Protocol (Mandatory)
Whenever finishing a task, ending a phase, or handing off to another AI:
1. **Update `docs/PROGRESS.md`:** Update current phase, completed items, known issues, and the exact **Next Step**.
2. **Write a Handoff Log:** Create `docs/logs/YYYY-MM-DD-<topic>.md` following `docs/logs/README.md` (what was done, files changed, commands/tests run & results, decisions made, next AI's starting point).
3. **Update `docs/DECISIONS.md`:** Record any new architectural, library, or UX decision as an ADR.
4. **Update `tasks/`:** Update task status and check off completed criteria.
