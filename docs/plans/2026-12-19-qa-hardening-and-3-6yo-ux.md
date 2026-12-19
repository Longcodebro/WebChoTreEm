# Plan: QA Hardening & Pre-Reader (3–6yo) UX Upgrade

- **Date:** 2026-12-19
- **Status:** Approved by Long ("cải thiện cái nào cũng được miễn sao hoàn thiện app tốt nhất để đưa vào sử dụng")
- **Goal:** Resolve all P0/P1/P2 findings from the QA & 3–6yo Pre-Reader UX Audit before production rollout.

## Scope
1. **Backend & Infrastructure Hardening (`apps/api`):**
   - Fix `StorageService` Presigned PUT URLs: sign with `S3_PUBLIC_ENDPOINT`, set `requestChecksumCalculation: 'WHEN_REQUIRED'`, and auto-bootstrap local S3 bucket + CORS + public-read policy in dev.
   - Guard `rbac-and-play.e2e-spec.ts` against wiping non-test databases (`DATABASE_URL` check).
   - Fix `AnalyticsService`: include empty classes for Teachers/Admins, aggregate per-child progress accurately, deduplicate `frequentMistakes` with `wrongCount`, return `childDisplayName` on session start, and support `childId` in CSV export.
   - Add `DELETE /questions/packs/:packId/items/:questionId` and bump `CreateChildUserDto.pin` max length to 32 for `ICON_SEQ`.
2. **Pre-Reader (3–6yo) Audio, Visual & Interaction Overhaul (`apps/web`):**
   - `AudioManager`: cache `vi-VN` voice via `voiceschanged`, add cancellable `speakSequence(...)` with active-step callbacks.
   - `QuizModal`: auto-read Question → Option A → B → C sequentially with active speaking highlight, make entire option card clickable (`≥ 112px` hit-box), add semantic visual pictograms for every option when no custom `imageUrl` is uploaded, and keep all touch targets `≥ 48×48px`.
   - `ChildJoinPage` & `PlayHubPage`: colorful animal avatars per `avatarKey`, real `ICON_SEQ` picture PIN + big numeric keypad, gate dev hints (`LA8K2M`, `1234`) strictly behind `import.meta.env.DEV`, protect `Đổi bé` from accidental taps.
   - 3 Game Scenes: dynamic `N`-question zones + stationary hit-box + auto-advance zone in `SafeGardenScene`; pixel-aligned claw + real drag capture + auto-advance level + fixed mobile speaker button in `EggPickerScene`; per-action celebration effects + gradual plant growth in `CareGardenScene`.
   - PWA: add crisp SVG favicon + PNG PWA icons (`192×192`, `512×512`) so zero 404s occur.
3. **Adult Dashboard Completeness (`apps/web`):**
   - `AdminPortalPage`: allow choosing `pinType` (`NONE`, `ICON_SEQ`, `PIN_4`), custom PIN, animal avatar, age group (`3-6`/`6-8`), custom adult `exitPin`, and reassigning a child's class.
   - `QuestionBankPage`: support option A/B/C image upload/URL without wiping on edit, plus delete question button.
   - `JourneyLogPage`: display `wrongCount` badge on frequent mistakes and pass `childId` to CSV export.
