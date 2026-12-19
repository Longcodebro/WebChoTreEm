# Master Plan — WebChoTreEm (Phases 1–5)

- **Status:** Audited — Ready for Long's Approval
- **Workflow Order:** **Thiết kế giao diện trên Stitch (Phase 1)** → **Hạ tầng, Docker, CI/CD, DB, Auth/RBAC & Mock Tests (Phase 2)** → **QuizEngine, Âm thanh & 3 Trò chơi (Phase 3)** → **Dashboards, Import & Xuất NCKH (Phase 4)** → **Triển khai Cloud Vercel + Render + Neon + R2 (Phase 5)**.

---

## Phase 1: Stitch UI/UX Design Blueprint (Design-Before-Code Gate)
- **Plan:** [`2026-12-19-phase-1-stitch-design.md`](./2026-12-19-phase-1-stitch-design.md)
- **Branch:** `docs/phase-1-stitch-design`
- **Goal:** Thiết kế toàn bộ hệ thống giao diện (Desktop + Mobile/Tablet) và Design System trên **Stitch**, trình bạn duyệt 100% trước khi viết bất kỳ dòng code Frontend nào.
- **Deliverables:**
  1. Project `WebChoTreEm` & **Design System** trên Stitch (màu pastel thân thiện trẻ 4–8 tuổi, font tròn rõ tiếng Việt, bo góc mềm, vùng chạm ≥ 48px).
  2. Các màn hình Auth & Trẻ vào chơi (Adult Login, Child Class-Code + Avatar/PIN, Adult "Góc của bé" Exit PIN).
  3. Play Hub & 3 màn hình Trò chơi + Shared Question Modal (Desktop & Mobile).
  4. 3 màn hình Dashboard (Admin, Teacher, Parent).
  5. Xuất `docs/design/DESIGN.md` & ánh xạ token Tailwind để code Phase 2–4 bám sát tuyệt đối.

---

## Phase 2: Foundation, Docker, CI/CD, DB/Seed, RBAC & Web Shell
- **Plan:** [`2026-12-19-phase-2-foundation.md`](./2026-12-19-phase-2-foundation.md)
- **Branch:** `feat/phase-2-foundation`
- **Prerequisite:** Phase 1 Stitch Design approved.
- **Deliverables:**
  1. Monorepo (`apps/web`, `apps/api`, `packages/shared-types`), pin **Node 22 LTS + pnpm 9 (corepack) + Prisma 6**, ESLint/Prettier/strict TS, `.gitignore`, `pnpm verify`.
  2. `docker-compose.yml` (`postgres`, `minio`, `minio-init`, `api`, `web`) + `docker-compose.test.yml`.
  3. **GitHub Actions CI DAG** (`.github/workflows/ci.yml`): Lint/Typecheck → BE Unit+Integration (Postgres + MinIO) & FE Vitest (mocked Audio/MSW) → Playwright Desktop/Mobile smoke + Docker Build check.
  4. **Prisma Schema + Migrations + Scripts:**
     - Đầy đủ thực thể đã kiểm duyệt (`users` + `exit_pin_hash`, `refresh_tokens`, `child_profiles` + `display_name`/`student_code`, `parent_child_links`, `classes`, `question_packs`, `questions`, `games`, `game_assignments`, `play_sessions`, `question_attempts` + `client_attempt_id`).
     - Tách riêng `bootstrap:admin` (Production-safe), `seed:questions` (90 câu chuẩn hóa + bảng `docs/content/90-questions-answer-review.md` cho bạn duyệt đáp án Trò 1 & 3), và `seed:dev` (chỉ chạy dev).
  5. **Auth, Admin-Only Provisioning, Child-Mode Lock & S3 Presigned Storage API + RBAC Matrix Tests:**
     - Zero public signup; chỉ `ADMIN` tạo tài khoản/lớp/liên kết.
     - Bearer Access JWT + Refresh Token Rotation (an toàn trên Safari/iPad cross-origin).
     - Rate Limiting (`@nestjs/throttler`) chống dò `join_code`/login.
     - Server-backed Child Mode lock (`is_child_mode_locked` + `exit_pin_hash`).
     - Test 100% ma trận phân quyền 4 vai trò + Mock S3 (`aws-sdk-client-mock`) + MinIO integration.
  6. **Frontend PWA Responsive Shell (bám sát Stitch `DESIGN.md`):** `/login`, `/play/join`, `/play` shell, `/dashboard` shell + Vitest (MSW/Audio mocks) + Playwright Desktop & Mobile smoke E2E.

---

## Phase 3: Shared QuizEngine, Hybrid Audio & 3 Responsive Games
- **Branch:** `feat/phase-3-games`
- **Deliverables:**
  1. **`AudioManager` & `Preloader`:** Web Audio API + Audio Guard (chống chồng tiếng), đọc MP3/WAV từ MinIO/R2, fallback Web Speech API (`vi-VN`), fallback an toàn sang SFX đóng gói sẵn nếu thiết bị không có giọng `vi-VN`.
  2. **Shared `QuizEngine` + `TelemetryQueue`:**
     - Khóa double-tap khi đang gửi đáp án; tự động resume phiên `IN_PROGRESS` nếu trẻ tải lại trang; hàng đợi `localStorage` gửi `client_attempt_id` idempotent khi rớt mạng.
     - Cho phép chọn lại đến khi đúng kèm phản hồi động viên; Backend lưu trung thực đáp án lần đầu, số lần chọn sai, `response_time_ms`.
  3. **`GameRegistry` + 3 Responsive Vector/SVG + Motion Scenes (co giãn theo `N` câu hỏi):**
     - **Game 1 — Vườn an toàn (`safe_garden`):** Nhân vật hoạt hình + `N` bong bóng (30 câu chuẩn), GPU-only `transform`/`opacity`, đúng hóa ngôi sao & mở khóa bóng tiếp theo.
     - **Game 2 — Quyền được vui chơi (`egg_picker`):** `ceil(N/3)` level (30 câu → 10 level: lv 1–3 gà, lv 4–6 vịt, lv 7–10 đà điểu) + kẹp gắp + rổ; hỗ trợ cả **Pointer Events kéo-thả** lẫn **chạm 2 bước**.
     - **Game 3 — Vườn chăm sóc (`care_garden`):** 3 chặng (`1/3` gieo hạt nảy mầm → `1/3` nước & phân bón → `1/3` cây trưởng thành tỏa sáng sai quả + chúc mừng).
  4. **Tests:** Vitest cho `QuizEngine`, `TelemetryQueue`, `AudioManager` (mock có/không có voice `vi-VN`), `GameRegistry`; Playwright E2E chơi thử trên Desktop (`1280x800`) và Mobile (`390x844`).

---

## Phase 4: Admin/Teacher/Parent Dashboards, Question Import & Research Export
- **Branch:** `feat/phase-4-dashboards`
- **Deliverables:**
  1. **Admin Portal (`/dashboard/admin`):** CRUD tài khoản Teacher/Parent/Child, quản lý Lớp (`join_code`), gán Giáo viên, liên kết Phụ huynh–Trẻ, quản lý Game templates.
  2. **Question Bank & Media Upload (`/dashboard/questions`):**
     - Form tạo/sửa câu hỏi + upload ảnh/audio trực tiếp qua **Presigned PUT URL** (MinIO/R2) kèm preview & nghe thử.
     - Import hàng loạt từ **Excel (`.xlsx`) / CSV / JSON** có validate schema & báo lỗi từng dòng.
  3. **Teacher & Parent Portals:**
     - Teacher: Xem lớp mình, giao `game_assignments`, theo dõi tiến độ từng bé, bật "Góc của bé".
     - Parent: Xem tiến độ các con liên kết, danh sách câu con hay chọn sai để kèm ở nhà, bật "Góc của bé".
  4. **Research Analytics & Export:** Biểu đồ/bảng tổng hợp + xuất **CSV/Excel** chi tiết từng lượt trả lời với tùy chọn **Ẩn danh (`student_code`)** hoặc **Đầy đủ họ tên**.
  5. **Tests:** Full Playwright E2E xuyên suốt 4 vai trò (Admin → Teacher → Child play → Parent view → Anonymized CSV export).

---

## Phase 5: Production Cloud Setup (Vercel + Render + Neon + Cloudflare R2)
- **Branch:** `chore/phase-5-deploy`
- **Deliverables:**
  1. `apps/web/vercel.json` (SPA rewrite + PWA cache headers).
  2. `render.yaml` & Production multi-stage Dockerfile cho `apps/api` (Node 22 LTS + `prisma migrate deploy` qua `DIRECT_URL`).
  3. Cấu hình Cloudflare R2 CORS cho Presigned PUT upload & checklist biến môi trường chi tiết cho Long thiết lập trên Vercel/Render/Neon/R2.
  4. Hướng dẫn chạy `bootstrap:admin` + `seed:questions` trên Neon & smoke check thực tế trên Desktop + Mobile/iPad.
