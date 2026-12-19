# System Architecture — WebChoTreEm

> **Status:** `AUDITED — READY FOR APPROVAL` (Self-audited on 2026-12-19 after `/grill-me`).  
> **Rule:** Do NOT write application code until Long approves this architecture and the active plans in `docs/plans/`.

---

## 1. Product Vision & Target Experience
**WebChoTreEm** là nền tảng **Responsive Web App (hỗ trợ PWA)** các trò chơi giáo dục tương tác cho trẻ **4–8 tuổi** (Mầm non lớn & đầu Tiểu học), phục vụ thử nghiệm nghiên cứu khoa học và mở rộng lâu dài nhiều trò chơi:
- **3 trò chơi khởi điểm** (30 câu/trò = 90 câu về Quyền được bảo vệ, Quyền được vui chơi, Quyền được chăm sóc).
- **Đa màn hình (Multi-screen Responsive + PWA):** Giao diện trang web và bố cục từng trò chơi tự thích ứng mượt mà trên PC/Laptop, Tablet (ngang/dọc), và Điện thoại; hỗ trợ cài đặt PWA lên màn hình chính.
- **Stitch-First UI Gate (`ADR-008`):** Thiết kế Design System và toàn bộ màn hình chính trên **Stitch** để duyệt trước khi code giao diện.
- **Kiến trúc mở rộng (Plugin/Registry):** Tách `QuestionPack` (nội dung) – `Game` (khung luật chơi) – `GameScene` (đồ họa/tương tác); tất cả 3 game co giãn linh hoạt theo số lượng câu hỏi `N` của bộ đề (không hardcode cứng 30 câu).

---

## 2. Tech Stack, Runtime Pins, Local Docker & Cloud Deployment

| Layer | Local / CI (Docker) | Production (Cloud) | Runtime / Engineering Notes |
| :--- | :--- | :--- | :--- |
| **Runtime & Pkg Mgr** | **Node 22 LTS** (pinned in Docker & CI) + **npm workspaces** | Node 22 LTS | Local host chạy Node 26 và có sẵn `npm`; pin Node 22 LTS trong Docker/CI + npm workspaces để không phụ thuộc cài thêm package manager ngoài. |
| **Frontend (PWA)** | React 19 + Vite + TypeScript + Tailwind CSS + Motion + `vite-plugin-pwa` | **Vercel** | Tách `/play` (60fps cho trẻ) và `/dashboard` (quản trị). |
| **Backend API** | NestJS (TypeScript) + **Prisma 6** + Swagger + `@nestjs/throttler` | **Render** | Kiến trúc module, RBAC Guards, ValidationPipe, Rate Limiting, CSV/XLSX export. |
| **Database** | PostgreSQL 16 (Docker) | **Neon** (Serverless Postgres) | Cấu hình `DATABASE_URL` (pooled) + `DIRECT_URL` (`prisma migrate deploy`). |
| **Object Storage** | **RustFS** (Docker, mã nguồn mở chuẩn S3 — thay MinIO đã khóa pull công khai) | **Cloudflare R2** (S3-compatible) | Cùng 1 `@aws-sdk/client-s3` adapter; dùng **Presigned PUT URL** cho upload để không tốn RAM 512MB trên Render. |
| **Testing & Mocks** | Jest + Supertest + Postgres Test DB; Vitest + Audio/TTS/MSW Mocks; Playwright (Desktop + Mobile) | GitHub Actions CI | Bắt buộc pass 100% trước khi merge/hoàn thành task. |

### Cross-Origin, Safari/iPad & Render Resilience (Audited)
- **Auth Token Transport (iPad/Safari-safe):** Vì `vercel.app` và `onrender.com` khác miền gốc (cross-site), Safari/iPad chặn third-party cookies mặc định. Do đó dùng **Bearer Access Token (ngắn hạn 15 phút trong memory)** + **Refresh Token Rotation** lưu hash trong bảng `refresh_tokens` (hỗ trợ thu hồi khi logout hoặc chuyển sang "Góc của bé"), kèm **CORS allowlist** chặt chẽ theo `FRONTEND_URL`. *(Tùy chọn bổ sung Vercel `/api/*` rewrite nếu sau này dùng chung custom domain).*
- **Render Cold-Start:** Endpoint `GET /health` gọn nhẹ (kiểm tra kết nối DB) + ghi chú warm-up ping trước giờ thử nghiệm trên lớp nếu dùng Render Free tier.
- **Upload Safety:** Backend cấp **Presigned PUT URL** có giới hạn MIME (`audio/mpeg`, `audio/wav`, `image/png`, `image/jpeg`, `image/webp`) và dung lượng (≤ 5MB audio, ≤ 2MB ảnh) → trình duyệt upload thẳng lên MinIO/R2 rồi xác nhận `storage_key`.

---

## 3. Monorepo Directory Structure
```text
WebChoTreEm/
├── .github/
│   └── workflows/
│       └── ci.yml                # DAG: lint/typecheck -> api-test & web-test -> e2e & docker-build
├── docker-compose.yml            # postgres, minio, minio-init, api, web (dev & local verify)
├── docker-compose.test.yml       # Ephemeral Postgres + MinIO cho integration/E2E
├── .env.example
├── .gitignore
├── package.json                  # pnpm@9 workspaces + root scripts (verify, test, lint)
├── docs/
│   └── design/                   # Exported Stitch DESIGN.md, screen references & Tailwind tokens
├── apps/
│   ├── web/                      # React + Vite + TypeScript + PWA
│   │   ├── public/               # PWA icons, manifest, bundled core SFX (pop, sparkle, cheer, retry)
│   │   └── src/
│   │       ├── core/             # API client, Auth/ChildMode guard, AudioManager, Preloader
│   │       ├── engine/           # Shared QuizEngine, QuestionModal, FeedbackBanner, TelemetryQueue
│   │       ├── games/            # GameRegistry + SafeGardenScene, EggPickerScene, CareGardenScene
│   │       └── dashboard/        # Admin, Teacher, Parent portals + Question Import/CRUD + CSV/XLSX Export
│   └── api/                      # NestJS + Prisma 6
│       ├── prisma/               # schema.prisma, migrations/, seed.ts (dev only), bootstrap-admin.ts
│       └── src/
│           ├── auth/             # Adult Login, Child JoinCode+Avatar/PIN, Adult Child-Mode Lock, Refresh Rotation, Throttler
│           ├── admin/            # Admin-only Provisioning (Teacher/Parent/Child), Classes, Parent-Child Links
│           ├── classes/          # Teacher class view & game assignments
│           ├── storage/          # S3/MinIO/R2 Presigned URL & media validation service
│           ├── questions/        # QuestionPacks, Questions CRUD, Excel/CSV/JSON parser & validator
│           ├── games/            # GameTemplates & GameAssignments
│           └── analytics/        # PlaySessions (resumable), QuestionAttempts (idempotent), CSV/XLSX export
└── packages/
    └── shared-types/             # Shared TypeScript contracts, Zod schemas, Progression calculators
```

---

## 4. Access Control & Security Model (Strict Admin Provisioning)

> **Quy tắc cốt lõi (`ADR-003`):** Chỉ `ADMIN` có quyền **tạo tài khoản** (`TEACHER`, `PARENT`, `CHILD`), tạo lớp học, gán giáo viên, xếp trẻ vào lớp, và liên kết `PARENT` ↔ `CHILD`. **Không có public signup**; các vai trò khác chỉ đăng nhập.

### Bootstrap Tài khoản Admin Đầu tiên
- Không phụ thuộc dữ liệu demo khi lên Production.
- Có script idempotent `pnpm --filter api bootstrap:admin` đọc `BOOTSTRAP_ADMIN_EMAIL` & `BOOTSTRAP_ADMIN_PASSWORD` từ biến môi trường (chỉ tạo nếu chưa có Admin nào).
- Script `seed.ts` (dữ liệu demo 4 vai trò) bị khóa chỉ chạy khi `NODE_ENV !== 'production'`; riêng bộ 90 câu hỏi chuẩn có thể nạp bằng lệnh riêng `seed:questions` an toàn ở mọi môi trường.

### Ma trận Quyền & Bảo mật Trẻ em
| Role | Capabilities | Login & Security Controls |
| :--- | :--- | :--- |
| **`ADMIN`** | Tạo/khóa tài khoản `TEACHER`, `PARENT`, `CHILD`; quản lý `classes` & gán `teacher_id`; xếp trẻ vào lớp; liên kết `PARENT` ↔ `CHILD`; quản lý `games` & `question_packs` chuẩn; xem & xuất toàn bộ dữ liệu NCKH (ẩn danh hoặc đầy đủ). | Email + Password (`argon2`/`bcrypt`), Rate Limited, Refresh Token Rotation. |
| **`TEACHER`** | Xem danh sách trẻ thuộc lớp mình phụ trách; tạo/sửa `question_packs` của mình; giao `game_assignments` cho lớp; xem tiến độ & xuất CSV/Excel lớp mình; bật **"Góc của bé"**. | Email + Password; chỉ truy cập được `class_id` thuộc mình (ownership guard). |
| **`PARENT`** | Xem danh sách con được liên kết; xem tiến độ & các câu con hay chọn sai; bật **"Góc của bé"** cho con chơi ở nhà. | Email + Password; chỉ truy cập được `child_id` có trong `parent_child_links`. |
| **`CHILD`** | Chơi các trò được giao; xem sao/thành tích của bản thân. | **Cách 1 (Mã lớp):** Nhập `join_code` 6 ký tự (chống dò bằng Rate Limit) → hiện Avatar + **`display_name` (biệt danh, không lộ họ tên đầy đủ)** → chọn bé (+ PIN 4 số hoặc chuỗi hình con vật nếu bật).<br>**Cách 2 (Góc của bé):** Khi Giáo viên/Phụ huynh bấm bật "Góc của bé", Backend **đổi phiên hiện tại sang Child-scoped token + khóa cờ `child_mode_locked`**. Dù trẻ tải lại trang hay gõ `/dashboard`, hệ thống vẫn giữ ở `/play` cho tới khi người lớn nhập `exit_pin` (xác thực qua Backend bằng `users.exit_pin_hash`) để mở lại phiên người lớn. |

---

## 5. Database Schema (Audited Entities)

1. **Identity, Sessions & Classroom Hierarchy:**
   - `users`: `id`, `email` (unique, nullable for `CHILD`), `password_hash` (nullable for `CHILD`), `exit_pin_hash` (nullable, dùng thoát "Góc của bé" cho `TEACHER`/`PARENT`), `role` (`ADMIN | TEACHER | PARENT | CHILD`), `full_name`, `is_active`, `created_at`.
   - `refresh_tokens`: `id`, `user_id`, `token_hash`, `family_id`, `is_child_mode_locked`, `acting_child_id` (nullable), `expires_at`, `revoked_at`.
   - `child_profiles`: `user_id` (PK/FK), `student_code` (unique, vd `HS-001` cho xuất ẩn danh NCKH), `display_name` (tên gọi thân mật hiện trên màn chọn Avatar), `avatar_key`, `pin_type` (`NONE | PIN_4 | ICON_SEQ`), `pin_hash` (nullable), `age_group` (`4-6 | 6-8`), `class_id` (FK nullable -> `classes.id`).
   - `parent_child_links`: `parent_id`, `child_id` (composite PK).
   - `classes`: `id`, `name`, `join_code` (unique 6 chars, loại trừ `0/O/1/I`), `teacher_id` (FK -> `users.id`).

2. **Content & Extensible Games:**
   - `question_packs`: `id`, `title`, `topic`, `age_group`, `created_by_id`, `is_shared`.
   - `questions`: `id`, `pack_id`, `order_index`, `prompt_text`, `prompt_image_url` (optional), `audio_url` (optional), `options_json` (`[{ key: 'A'|'B'|'C', text, imageUrl? }]`), `correct_key`, `metadata_json` (`level?`, `animalType?`, `stage?`).
   - `games`: `id`, `key` (`safe_garden` | `egg_picker` | `care_garden` | ...), `name`, `progression_type` (`LINEAR` | `LEVEL_GROUPS` | `THREE_STAGES`), `config_json`.
   - `game_assignments`: `id`, `game_id`, `pack_id`, `class_id` (nullable), `child_id` (nullable), `assigned_by_id`, `is_active`.

3. **Scientific Research Telemetry (Resumable & Idempotent):**
   - `play_sessions`: `id`, `child_id`, `assignment_id`, `device_type` (`DESKTOP | TABLET | MOBILE`), `started_at`, `completed_at`, `total_questions`, `answered_count`, `first_try_correct_count`, `status` (`IN_PROGRESS | COMPLETED`).
   - `question_attempts`: `id`, `client_attempt_id` (UUID unique — chống ghi trùng khi trẻ bấm nhanh hoặc sync offline), `session_id`, `question_id`, `attempt_number`, `selected_key`, `is_correct`, `response_time_ms`, `created_at`.

---

## 6. Frontend Game Architecture, Audio & 60fps Guarantees

1. **Dynamic Scaling per Game Scene (Không vỡ khi bộ đề có `N` câu bất kỳ):**
   - `safe_garden`: Hiển thị `N` bong bóng (30 cho bộ chuẩn); trả lời đúng biến thành ngôi sao & mở khóa câu kế tiếp.
   - `egg_picker`: Chia `N` câu thành `ceil(N / 3)` level (30 câu → 10 level: lv 1–3 gà, lv 4–6 vịt, lv 7–10 đà điểu); hỗ trợ cả **Pointer Events kéo-thả** lẫn **chạm 2 bước**.
   - `care_garden`: Chia `N` câu thành 3 chặng đều nhau (`1/3` gieo hạt nảy mầm, `1/3` giọt nước & phân bón, `1/3` cây lớn tỏa sáng sai quả; 30 câu → 10–10–10).
2. **Shared `QuizEngine` + Offline-Safe `TelemetryQueue`:**
   - Trạng thái `IDLE -> QUESTION_OPEN -> SUBMITTING -> FEEDBACK_WRONG | FEEDBACK_CORRECT -> PROGRESSION_COMPLETE` (khóa nút bấm trong trạng thái `SUBMITTING` chống double-tap của trẻ nhỏ).
   - Resume tự động nếu trẻ tải lại trang giữa chừng (`play_sessions.status === IN_PROGRESS`).
   - Nếu mạng chập chờn: lưu attempt (kèm `client_attempt_id`) vào hàng đợi `localStorage` và tự đồng bộ lại (idempotent).
3. **Resilient Hybrid Audio Pipeline:**
   - Preload file âm thanh từ `audio_url` (MinIO/R2) qua **Web Audio API** + **Audio Guard** (luôn dừng tiếng cũ trước khi phát tiếng mới).
   - Fallback sang **Web Speech API (`vi-VN`)** khi `audio_url` trống; nếu trình duyệt không có giọng `vi-VN`, tự động phát SFX đóng gói sẵn trong `apps/web/public/sfx/` + hiệu ứng chữ nổi bật, không bao giờ treo màn hình.
4. **Graphics & Multi-Screen Layout:**
   - Custom **Vector/SVG + CSS/Motion**, GPU-only (`transform`, `opacity`), vùng chạm ≥ 48×48px, layout co giãn mượt trên Desktop (`1280×800+`), Tablet (ngang/dọc), và Mobile (`390×844`).

---

## 7. Testing, Mocking & CI/CD Pipeline

1. **3-Tier Automated Testing + Mocks:**
   - **Backend (Jest + Supertest + Postgres Test DB):** Test 100% ma trận phân quyền 4 vai trò, rate-limit, Adult Child-Mode lock/exit, idempotent attempts, anonymized CSV/XLSX export; Mock S3 (`aws-sdk-client-mock`) ở unit test + MinIO ở integration test.
   - **Frontend (Vitest + Testing Library + MSW):** Unit test `QuizEngine` (gồm debounce double-tap, resume, offline queue), progression calculators, `AudioManager` (mock `AudioContext`, `speechSynthesis` có/không có giọng `vi-VN`).
   - **E2E (Playwright — Desktop `1280x800` & Mobile `390x844`):** Luồng full từ Admin → Teacher → Child play (đúng/sai + Child Mode lock) → Export CSV. Upload HTML report & screenshots khi fail.
2. **GitHub Actions CI DAG (`.github/workflows/ci.yml`):**
   - Stage 1 (song song): `lint-format-typecheck`
   - Stage 2 (song song sau Stage 1): `api-test` (Postgres 16 + MinIO service containers) & `web-test` (Vitest)
   - Stage 3 (sau Stage 2): `e2e-playwright` (Desktop + Mobile) & `docker-build` (verify Dockerfile `api` + `web`).
