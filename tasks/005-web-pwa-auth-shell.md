# Task 005: Frontend PWA Shell, Responsive Auth, 3 Special Games & Dashboards (`apps/web`)
- **Status:** done
- **Phase:** 2 (Web Shell) + 3 (3 Special Games) + 4 (Journey Log & Admin Portal UI)
- **Branch:** `feat/phase-1-2-stitch-and-backend`
- **Dependencies:** Long approved Stitch + hand-painted storybook visual direction (`ADR-011`); Backend (`tasks/002`–`004`) completed.

## Objective
Scaffold and build `apps/web` (React 19 + Vite 6 + TypeScript + Tailwind CSS v4 + `lucide-react` + `vite-plugin-pwa`) faithfully implementing the approved Design System (`docs/design/DESIGN.md`), responsive Adult Login (`/login`), Child Class Join & Avatar/PIN picker (`/play/join`), Play Hub (`/play`) with Adult Exit PIN modal, Shared `QuizModal` + Hybrid AudioManager, 3 interactive games with hand-painted watercolor backgrounds & transparent sprites (`SafeGardenScene`, `EggPickerScene`, `CareGardenScene`), `JourneyLogPage` (with Anonymized CSV export), and clean 2-column `AdminPortalPage`.

## Acceptance Criteria
- [x] Tailwind semantic theme tokens match `docs/design/DESIGN.md` (`#FDFBF5`, `#1D7A5F`, `#F59E0B`, `#E14B3C`, `Be Vietnam Pro`, `lucide-react` icons).
- [x] Adult Login, Child Join (`join_code` + Avatar/PIN), Adult Exit PIN lock/unlock, 3 interactive 30-question games, Journey Log + CSV export, and Admin Portal wired to live NestJS API (`http://localhost:4000`).
- [x] Responsive verified via Browser QA subagent at Desktop (`1440x900`) and Mobile (`390x844`) with zero console errors, zero broken images, and zero document-level horizontal overflow.
- [x] `npm run verify` (`lint`, `format:check`, `typecheck`, Vitest unit tests), `npm run build` (Vite PWA `dist/sw.js`), and `npm run test:e2e` (5/5 RBAC + Play Postgres E2E) pass 100%.
