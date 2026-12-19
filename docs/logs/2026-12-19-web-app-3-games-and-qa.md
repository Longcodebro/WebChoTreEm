# Handoff Log: Frontend PWA (`apps/web`), 3 Watercolor Interactive Games, Pre-Reader UX & Live Browser QA
- **Date:** 2026-12-19
- **Agent / Model:** Antigravity
- **Phase / Task:** Phase 2–4 Frontend (`tasks/005-web-pwa-auth-shell.md`) + Backend Concurrency Hardening

## Summary of Changes
- Built the complete React 19 + Vite 6 + TypeScript + Tailwind CSS v4 + `vite-plugin-pwa` web app (`apps/web`), wired end-to-end to the live Docker NestJS API (`http://localhost:4000`).
- Combined Long's approved watercolor storybook backgrounds & transparent hand-painted sprites (`apps/web/public/assets/games/`, 17 assets synced with `docs/design/game-assets/`) with the special gameplay mechanics (`ADR-011`).
- Applied **Pre-Reader Visual & Audio-First UX (`ADR-012`)** per Long's feedback across `/play`, all 3 games, and `QuizModal`: removed multi-digit numbers, fractions (`1/30`, `Level 1/10`, `0/10`, `A/B/C`), and long instructional paragraphs from child screens, replacing them with visual stars, animal thumbnails, egg silhouettes, growth-stage medallions, Circle/Star/Heart badges, and prominent speaker buttons.
- Fixed a real-world concurrency race condition caught during live Browser QA (React 19 StrictMode firing concurrent `POST /play/sessions/start` requests that created duplicate `IN_PROGRESS` sessions): added PostgreSQL transaction-level `pg_advisory_xact_lock` in `AnalyticsService.startOrResumeSession` and deterministic ordering (`answeredCount DESC, startedAt DESC`) in both `AnalyticsService` and `GamesService`.
- Cleaned enclosed white regions inside `sprite-basket.png` handle arch and `sprite-nest.png` twig gaps; added `whitespace-nowrap` to Admin table headers; added `npm --workspace @webchotreem/web run build` to `.github/workflows/ci.yml`.

## Files Created / Modified
- `apps/web/src/index.css` — Semantic tokens (`--bg-canvas`, `--primary`, `--accent-amber`, `--accent-coral`, etc.), 3D tactile button styles, GPU animations respecting `prefers-reduced-motion`.
- `apps/web/src/core/{api.ts,auth-context.tsx,audio-manager.ts,audio-manager.spec.ts}` — Bearer JWT + refresh rotation, hybrid audio/TTS manager with Audio Guard & Vitest tests.
- `apps/web/src/engine/{game-types.ts,QuizModal.tsx}` — Shared retry-until-correct quiz engine with shape badges (Circle/Star/Heart), auto-read & per-option speaker buttons, double-tap lock, idempotent `clientAttemptId`, and `responseTimeMs`.
- `apps/web/src/games/{SafeGardenScene.tsx,EggPickerScene.tsx,CareGardenScene.tsx,GameRegistry.tsx,game-registry.spec.ts}` — All 3 distinct pre-reader games + extensible registry.
- `apps/web/src/pages/{ChildJoinPage.tsx,AdultLoginPage.tsx,PlayHubPage.tsx,GamePlayPage.tsx,JourneyLogPage.tsx,AdminPortalPage.tsx}` — Complete 4-role UI flows + Adult Exit PIN lock + Anonymized NCKH CSV export.
- `apps/web/public/assets/games/*` & `docs/design/game-assets/*` — 3 WebP 16:9 watercolor backgrounds + 14 transparent PNG sprites (basket & nest enclosed-hole cleaned).
- `apps/api/src/analytics/analytics.service.ts` & `apps/api/src/games/games.service.ts` — `pg_advisory_xact_lock` session deduplication & progress ordering.
- `.github/workflows/ci.yml` — Added `@webchotreem/web` production build gate.
- `docs/DECISIONS.md` (`ADR-012`), `docs/PROGRESS.md`, `tasks/005-web-pwa-auth-shell.md`.

## Verification & Checks Run
- `npm run format:write && npm run verify && npm run build` — **PASS** (`eslint`, `prettier`, `tsc --noEmit` across all 3 workspaces, `shared-types` 3/3, `api` unit 5/5, `web` Vitest 4/4, Vite PWA production bundle `dist/sw.js`).
- `docker compose up -d --build api` & `curl --noproxy '*' http://localhost:4000/health` — **PASS** (`{"status":"ok","database":"connected"}`).
- `npm run test:e2e` (against real Docker Postgres) — **PASS** (5/5 RBAC, Child Join, Idempotent Play/Resume, Anonymized CSV, Child Mode server lock).
- Live Browser QA (`http://localhost:5173`, verified against `BROWSER_HOST_FACTS`) — **PASS** on Desktop (`1440x900`) & Mobile (`390x844`):
  - `/play/join`, `/login`, `/dashboard/admin`, `/dashboard/journey`, `/play`, Game 1 (+ `QuizModal` wrong/right retry & cross-reload persistence), Game 2, Game 3: zero console errors, zero failed network requests, zero broken images, zero horizontal overflow.

## Decisions / Gotchas
- **Vite HMR transient empty-file gotcha:** Running `prettier --write` immediately after bulk `write_file` edits caused Vite dev server to briefly cache an empty module for `EggPickerScene.tsx`. Restarting with `vite --force` resolved it cleanly.
- **React 19 StrictMode double-mount:** Always guard session-creation endpoints on the server with DB advisory locks or unique partial indexes (`pg_advisory_xact_lock` implemented).

## Next AI Starting Point
1. Confirm Long's review of the 90-question answer key sheet (`docs/content/90-questions-answer-review.md`).
2. Add Phase 4 remaining Teacher/Admin UI tabs: Question Bank CRUD & bulk import UI + S3 presigned media upload + "Bật Góc của bé" child-picker modal inside `JourneyLogPage`.
3. Prepare Phase 5 cloud deployment configs (`vercel.json`, `render.yaml`) for Vercel + Render + Neon + Cloudflare R2.
4. Remind Long to verify his GitHub SSH alias before committing/pushing `feat/phase-1-2-stitch-and-backend`.
