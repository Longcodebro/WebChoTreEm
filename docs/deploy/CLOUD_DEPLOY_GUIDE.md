# Hướng Dẫn Triển Khai Production — Vườn Quyền Của Bé (`WebChoTreEm`)

Kiến trúc triển khai miễn phí / chi phí tối ưu cho nghiên cứu khoa học:
- **Frontend PWA:** Vercel (`apps/web`, cấu hình [`apps/web/vercel.json`](../../apps/web/vercel.json))
- **Backend API:** Render (`apps/api`, Blueprint [`render.yaml`](../../render.yaml), multi-stage Docker Node 22 LTS)
- **Database:** Neon PostgreSQL 16 (2 connection strings: pooled `DATABASE_URL` + direct `DIRECT_URL`)
- **Object Storage (Ảnh & Giọng đọc):** Cloudflare R2 (tương thích 100% S3 Presigned PUT URL)

---

## Bước 1: Thiết lập Database trên Neon PostgreSQL
1. Tạo project mới trên [Neon](https://neon.tech) (chọn region **Singapore `ap-southeast-1`** để độ trễ thấp nhất tại Việt Nam).
2. Lấy 2 chuỗi kết nối:
   - **`DATABASE_URL`** (Pooled connection string — có `-pooler` trong hostname, `?sslmode=require`).
   - **`DIRECT_URL`** (Direct connection string — không có `-pooler`, dùng cho Prisma schema push / migrate).
3. Chạy khởi tạo bảng + Admin gốc + 90 câu hỏi chuẩn từ máy local (chỉ chạy 1 lần, **tuyệt đối không chạy `seed:dev` lên Production**):
```bash
export DATABASE_URL="postgresql://..."
export DIRECT_URL="postgresql://..."
export BOOTSTRAP_ADMIN_EMAIL="admin@truongcuaban.edu.vn"
export BOOTSTRAP_ADMIN_PASSWORD="MatKhauManh!2026"
export BOOTSTRAP_ADMIN_NAME="Quản trị viên hệ thống"
export BOOTSTRAP_ADMIN_EXIT_PIN="2468"

npm --workspace @webchotreem/api exec prisma db push
npm --workspace @webchotreem/api run bootstrap:admin
npm --workspace @webchotreem/api run seed:questions
```

---

## Bước 2: Thiết lập Bucket ảnh/âm thanh trên Cloudflare R2
1. Tạo bucket tên `vuon-quyen-media` trên Cloudflare R2.
2. Bật **Public Development URL** (hoặc gắn custom domain `media.tenmiencuaban.vn`) → lấy làm `S3_PUBLIC_ENDPOINT`.
3. Vào **Settings → CORS Policy**, dán nội dung từ [`docs/deploy/r2-cors.json`](./r2-cors.json) (nhớ đổi `https://vuonquyencuabe.vercel.app` thành domain Vercel thật của bạn).
4. Tạo **R2 API Token** (quyền *Object Read & Write* cho bucket `vuon-quyen-media`) → lấy `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, và `S3_ENDPOINT` (`https://<ACCOUNT_ID>.r2.cloudflarestorage.com`).

---

## Bước 3: Triển khai Backend API trên Render
1. Vào [Render](https://render.com) → **New → Blueprint** → chọn repo GitHub `WebChoTreEm` (tự động đọc [`render.yaml`](../../render.yaml)).
2. Điền các biến môi trường `sync: false`:
   - `FRONTEND_URL`: `https://<your-vercel-domain>.vercel.app` (nếu có nhiều domain, cách nhau dấu phẩy).
   - `DATABASE_URL` & `DIRECT_URL`: từ Bước 1 (Neon).
   - `S3_ENDPOINT`, `S3_PUBLIC_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`: từ Bước 2 (Cloudflare R2).
3. Sau khi deploy xong, kiểm tra:
   - `GET https://<your-render-api>.onrender.com/health` → trả `{"status":"ok","database":"connected"}`.
   - `GET https://<your-render-api>.onrender.com/docs` → mở Swagger UI.

---

## Bước 4: Triển khai Frontend PWA trên Vercel
1. Vào [Vercel](https://vercel.com) → **Add New Project** → chọn repo GitHub `WebChoTreEm`.
2. Cấu hình:
   - **Root Directory:** `apps/web`
   - **Environment Variable:** `VITE_API_URL=https://<your-render-api>.onrender.com`
3. Deploy → Vercel tự động áp dụng [`apps/web/vercel.json`](../../apps/web/vercel.json) (SPA rewrite + PWA service worker headers).
4. Quay lại Render cập nhật chính xác `FRONTEND_URL` bằng domain Vercel vừa tạo và cập nhật lại R2 CORS nếu cần.

---

## Bước 5: Danh sách kiểm tra thực tế sau triển khai (Production Smoke Checklist)
- [ ] Mở `/login` trên **Desktop** và **iPad/Safari (iOS)**: đăng nhập tài khoản Admin tạo ở Bước 1, tạo thử 1 Giáo viên + 1 Lớp (`joinCode`) + 1 Phụ huynh + 1 Trẻ.
- [ ] Vào `/dashboard/questions`: thử upload 1 ảnh minh họa qua S3 Presigned PUT URL lên Cloudflare R2 và kiểm tra ảnh hiển thị bình thường.
- [ ] Giao 3 trò chơi cho lớp mới trong `/dashboard/journey` → nút **Giao bài**.
- [ ] Trên **Mobile/iPad**: vào `/play/join` bằng mã lớp, chơi thử 1 câu ở mỗi trò (xác nhận loa đọc tiếng Việt, chọn sai được chọn lại, chọn đúng lưu tiến độ sau khi tải lại trang).
- [ ] Trên thiết bị Phụ huynh: bấm **Bật Góc của bé** → xác nhận nhấn Refresh hoặc gõ `/dashboard/journey` vẫn bị khóa ở `/play`, chỉ mở lại khi nhập đúng PIN người lớn.
- [ ] Trên tài khoản Giáo viên/Admin: bấm **Xuất CSV** với tùy chọn **Ẩn danh NCKH** bật → mở file bằng Excel xác nhận tiếng Việt có dấu chuẩn UTF-8 BOM và cột tên học sinh hiển thị mã `HS-xxx`.
