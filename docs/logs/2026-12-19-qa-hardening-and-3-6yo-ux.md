# Handoff Log: Full QA Audit, 3–6yo Pre-Reader UX Overhaul & System Hardening
- **Date:** 2026-12-19
- **Agent / Model:** Antigravity
- **Phase / Task:** Post-Phase 5 QA Audit & Remediation ([plan](../plans/2026-12-19-qa-hardening-and-3-6yo-ux.md))

## Summary of Changes
### 1. Pre-Reader (3–6yo) Audio, Visual & Gameplay Upgrades (`apps/web`)
- **`AudioManager` (`apps/web/src/core/audio-manager.ts`):** Added `voiceschanged` caching for `vi-VN` voices and cancellable `speakSequence(...)` with active-step callbacks (Audio Guard).
- **`QuizModal` + `option-visuals.tsx` (`apps/web/src/engine/`):**
  - Auto-reads Question → Option A → B → C sequentially on open with live amber highlight ring; big "Nghe lại" replays full sequence.
  - Made entire option card clickable (fixed `22px` mobile hit-box → now `326×128px` mobile, `219×210px` desktop) with separated `48×48px` corner speaker buttons.
  - Added neutral context-matched pictograms (Vietnamese Unicode-safe regexes) for every option when custom `imageUrl` is not uploaded yet.
- **`ChildJoinPage` & `child-avatars.tsx` (`apps/web/src/core/child-avatars.tsx`, `apps/web/src/pages/ChildJoinPage.tsx`):**
  - Added 8 colorful animal avatars (`rabbit`, `cat`, `dog`, `duck`, `squirrel`, `turtle`, `sun`, `flower`) + per-card `48×48px` speaker buttons.
  - Implemented visual 3-picture `ICON_SEQ` PIN picker and large tactile `PIN_4` keypad; gated dev hints (`LA8K2M`, `1234`) behind `import.meta.env.DEV`.
- **`PlayHubPage` & `GamePlayPage`:** Made whole garden thumbnails clickable, added accidental-logout confirmation on `Đổi bé`, removed `1234` hint from Adult Exit PIN placeholder, wired real `childDisplayName` into scenes, and improved offline queue messaging.
- **3 Games Polish:**
  - `SafeGardenScene`: dynamic `N`-question zones & proportional safety gift thresholds (`ADR-009`), stationary `<button>` hit-boxes (clickable without animation jitter), auto-advance zone, voice-enabled gifts.
  - `EggPickerScene`: aligned rail & tongs directly over the 3-egg grid (`0px` drift on both `1440px` and `390px`), fixed mobile speaker oval squish (`48×48px`), auto-advance level, live visual pointer drag with `setPointerCapture`.
  - `CareGardenScene`: action-specific celebration effects (seed / water / fertilizer / harvest), continuous plant scaling + 5 blooming progress buds per stage.
- **PWA Assets (`apps/web/public/`, `index.html`, `vite.config.ts`):** Added `favicon.svg`, `pwa-192x192.png`, `pwa-512x512.png`, manifest icons (0 console 404s).

### 2. Backend, S3 Upload, Analytics & Dashboard Hardening (`apps/api` + `apps/web`)
- **`StorageService` (`apps/api/src/storage/storage.service.ts`) & `docker-compose.yml`:** Dual internal/signing S3 clients (`S3_PUBLIC_ENDPOINT`), `requestChecksumCalculation: 'WHEN_REQUIRED'`, `S3_REGION=us-east-1` for local RustFS, auto-init bucket + CORS + public-read policy. Verified live **PUT 200** + **Public GET 200**.
- **E2E Safety Guard (`apps/api/test/rbac-and-play.e2e-spec.ts`):** Refuses to wipe non-test databases unless targeting a test DB (`:5433`/name contains `test`) or `ALLOW_E2E_DB_RESET=true`.
- **`AnalyticsService` & `AnalyticsController`:** Queries managed classes directly (includes empty classes), computes per-child best progress averaged across class instead of single latest session, deduplicates `frequentMistakes` with `wrongCount`, returns `child.displayName` on session start, supports `childId` in `/analytics/export.csv`.
- **Admin & Question Bank:** Added `DELETE /questions/packs/:packId/items/:questionId`, bumped `CreateChildUserDto.pin` max length to 32 for `ICON_SEQ`, upgraded `AdminPortalPage` (avatar, age group, `NONE`/`ICON_SEQ`/`PIN_4`, custom adult `exitPin`, inline child class reassignment) and `QuestionBankPage` (option A/B/C S3 image upload/preserve + delete question).

## Verification & Checks Run
- `npm run format:write && npm run verify && npm run build` — **PASS** (ESLint, Prettier, `tsc --noEmit` x3, `shared-types` 3/3, `api` unit 5/5, `web` Vitest 11/11, Vite PWA build).
- Live S3 Presigned Upload test (`http://localhost:4000/storage/presign-upload` → `PUT http://localhost:9000/...` → `GET` public URL) — **PASS (HTTP 200 & HTTP 200, zero CRC32 mismatch)**.
- Isolated E2E (`docker-compose.test.yml` port `5433`) — **PASS 5/5** (and safety guard verified blocking `.env` dev DB).
- Live Playwright Visual & DOM QA (`1440×900` Desktop & `390×844` Mobile) — **PASS**:
  - `0` console errors, `0` failed requests, `0` horizontal overflows, `0` broken images.
  - `0` buttons `< 48px` across all child screens (`ChildJoin`, `PlayHub`, `Game 1`, `QuizModal`, `Game 2`, `Game 3`).
  - `QuizModal` Option A hit-box: `326×128px` (mobile) / `219×210px` (desktop); `EggPicker` claw alignment: `0px` drift, speaker `48×48px`.

## Next AI Starting Point
1. Ready for Long's live walkthrough at `http://localhost:5173`, 90-question review (`docs/content/90-questions-answer-review.md`), Git commit/push (verify GitHub SSH alias first), and cloud deployment (`docs/deploy/CLOUD_DEPLOY_GUIDE.md`).
