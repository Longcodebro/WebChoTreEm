# Design System & Final Stitch Blueprint — Vườn Quyền Của Bé (`WebChoTreEm`)

- **Brand Name:** **Vườn Quyền Của Bé**
- **Aesthetic Direction:** **Tactile Preschool Toybox & Warm Botanical Clean UI** (thực tế như học cụ mầm non / Khan Academy Kids / Duolingo ABC, tuyệt đối không dùng tranh AI màu nước ảo hay lồng card rối).
- **Final Approved Stitch Project:** `projects/6691488799680761374` — https://stitch.google.com/projects/6691488799680761374
- **Stitch Design System:** `assets/3de7ce59da4d41f0ba2e82261220eb2f`

---

## 1. Semantic Design Tokens (WCAG AA ≥ 4.5:1)

| Semantic Token | Hex | Role |
| :--- | :--- | :--- |
| `--bg-canvas` | `#FDFBF5` | Nền kem ấm dịu mắt |
| `--surface-card` | `#FFFFFF` | Thẻ nổi viền `2px solid #E6E2D5`, bo góc lớn (`20px–24px`) |
| `--surface-hero` | `#FFF3DA` | Nền khung Hero Trang chủ ấm áp |
| `--surface-question` | `#EEF7F2` | Khung đọc câu hỏi dịu mắt |
| `--primary` | `#1D7A5F` | Xanh lá đậm CTA chính (nút 3D có viền đáy `#135743` 4px) |
| `--accent-amber` | `#F59E0B` | Thanh tiến độ, mục đang mở tiếp theo, sao thưởng |
| `--accent-coral` | `#E14B3C` | Nút hành động cơ học chính (`GẮP TRỨNG!`) |
| `--text-primary` | `#1D2923` | Chữ tiêu đề & nội dung chính |
| `--text-secondary` | `#54635B` | Nhãn phụ, mô tả ngắn, mục sắp mở |

- **Typography:** `Be Vietnam Pro` / `Nunito` (đậm rõ dấu tiếng Việt, nút chạm trẻ em ≥ `48×48px`).
- **Icons:** Đồng nhất từ **`lucide-react`** cho mọi thành phần điều hướng, bảng quản trị và nút chức năng.

---

## 2. Final Verified Stitch Screens (`projects/6691488799680761374`)

| # | Screen | Screen ID | Special Gameplay / Layout Spec |
| :--- | :--- | :--- | :--- |
| 01 | Trang chủ — Chọn khu vườn (Play Hub) | `cbc3a1f8f0114f0fb16fd52f12a59002` | Hero banner + 3 khu vườn đang mở + 4 chip khu vườn sắp mở |
| 02 | Câu hỏi & Trả lời (Shared Question UI) | `7b6de20e548b4e8794543bfdf09a0a73` | 3 thẻ đáp án 3D có loa đọc từng đáp án + minh họa phẳng sạch |
| 03 | **Trò 1: Vườn an toàn** *(Lễ hội Bong bóng & 3 Khu vực)* | `912afb8b3ba3453496c9ebe5afe08a8f` | 3 khu vực thực tế (Sân trường / Siêu thị / Khu phố), nút `Dừng gió`, 10 bóng/khu, **Tủ 6 Vật Phẩm An Toàn** mở mỗi 5 sao |
| 04 | **Trò 2: Vườn vui chơi** *(Máy Gắp Trứng & Sân Chơi Mơ Ước)* | `774e090abbb04a8aad1de1c19b992763` | Khung máy gắp gỗ (Gà 1–3 / Vịt 4–6 / Đà điểu 7–10), nút cơ học `← Trái` / `GẮP TRỨNG!` / `Phải →` + kéo/chạm trực tiếp, **Sân Chơi Mơ Ước** mở 10 món |
| 05 | **Trò 3: Vườn chăm sóc** *(Góc Làm Vườn Mầm Non 3 Chặng)* | `5b53438fe7b84a049498f70f093a2ce5` | Ban công/vườn mầm non có thẻ `Cây của Bé Na`, **bong bóng nhu cầu thực tế** của cây, **Khay 4 Dụng cụ** (Gói hạt & Xẻng, Bình tưới, Phân hữu cơ, Giỏ thu hoạch) |
| 06 | **Nhật Ký Hành Trình** (Giáo viên & Phụ huynh) | `c5ebbdfd77614787a832df2d6756ab0d` | Lọc lớp/bé, 3 chỉ số inline, tiến độ 7 khu vườn, danh sách câu hay chọn nhầm + nút `Ẩn danh NCKH` / `Xuất CSV` / `Bật Góc của bé` |
| 07 | **Cổng Quản Trị** (Admin Portal) | `011c2665d3094eccb3399dd59381ec82` | Bố cục 2 cột thoáng (Sidebar 224px + bảng full-width không cắt cột), chỉ Admin tạo tài khoản 4 vai trò |
