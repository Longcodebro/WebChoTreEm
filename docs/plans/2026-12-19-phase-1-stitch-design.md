# Plan: Phase 1 — Stitch UI/UX Design Blueprint (Design-Before-Code Gate)
- **Phase:** 1
- **Status:** Audited — Ready for Long's Approval
- **Owner:** AI (via Stitch MCP, tracked on branch `docs/phase-1-stitch-design`)
- **Prerequisite:** Long approves `docs/ARCHITECTURE.md`, `docs/plans/2026-12-19-master-plan.md`, and this plan.

## 1. Goal & Scope
Tạo project **WebChoTreEm** trên **Stitch**, thiết kế Design System đồng nhất và toàn bộ các màn hình cốt lõi (Desktop & Mobile/Tablet) để Long kiểm tra và duyệt trước khi viết bất kỳ code giao diện nào ở Phase 2–4.

**In Scope:**
1. **Stitch Project & Design System:**
   - Phong cách: Vườn cổ tích hiện đại — bảng màu pastel tươi sáng có độ tương phản tốt cho trẻ 4–8 tuổi (xanh lá mềm, vàng nắng, xanh trời, san hô ấm), font tiếng Việt tròn rõ (`Be Vietnam Pro` / `Nunito` / `Quicksand`), bo góc lớn thân thiện, nút chạm tối thiểu ≥ 48×48px.
   - Tách rõ cảm giác thị giác: **Khu Trẻ chơi** sinh động, ít chữ, nút to ↔ **Khu Quản lý (Dashboard)** sạch sẽ, hiện đại, dễ đọc bảng số liệu NCKH.
2. **Core Screens to Generate on Stitch (10 screens):**
   - `S01` — **Adult Login** (Desktop): Đăng nhập cho Admin / Giáo viên / Phụ huynh (không có nút đăng ký) + nút chuyển nhanh sang "Bé vào chơi".
   - `S02` — **Child Class Join & Avatar Picker** (Tablet/Mobile): Nhập mã lớp 6 ký tự → lưới Avatar + biệt danh lớn, dễ chạm (+ modal nhập PIN hình con vật).
   - `S03` — **Kid Play Hub** (Desktop & Mobile): Chọn 1 trong 3 trò chơi được giao (Vườn an toàn, Quyền được vui chơi, Vườn chăm sóc), hiển thị số sao & nút thoát có khóa PIN người lớn.
   - `S04` — **Game 1: Vườn an toàn** (Desktop/Tablet): Nhân vật hoạt hình + 30 quả bóng bay nhiều màu + thanh tiến độ sao.
   - `S05` — **Shared Question Modal + Feedback State** (Mobile/Tablet): Khung câu hỏi dùng chung (nút loa to đọc câu hỏi, ảnh minh họa tùy chọn, 3 thẻ đáp án A/B/C to rõ, trạng thái khen "Đúng rồi! Bé giỏi quá!" & nhắc dịu dàng "Bé chọn lại nhé!").
   - `S06` — **Game 2: Quyền được vui chơi** (Desktop/Tablet): Cảnh nông trại với gà/vịt/đà điểu, 3 quả trứng, rổ đựng, kẹp gắp + thanh level 1–10.
   - `S07` — **Game 3: Vườn chăm sóc** (Desktop/Tablet): Khu vườn với cây đang phát triển qua 3 chặng (gieo hạt → giọt nước & phân bón → cây sai quả tỏa sáng).
   - `S08` — **Admin Dashboard** (Desktop): Quản lý tài khoản 4 vai trò, danh sách Lớp (kèm `join_code`), liên kết Phụ huynh–Trẻ.
   - `S09` — **Teacher Dashboard & Research Export** (Desktop): Quản lý lớp, giao trò chơi/bộ câu hỏi, biểu đồ tỷ lệ đúng lần đầu, nút xuất CSV/Excel (toggle Ẩn danh).
   - `S10` — **Parent Dashboard** (Mobile): Theo dõi tiến độ của con, xem các câu con hay chọn sai, nút lớn "Mở Góc của bé".
3. **Design Handoff Artifacts in Repo:**
   - Lưu `docs/design/DESIGN.md` (Stitch `projectId`, danh sách `screenId`, bảng màu, typography, spacing, Tailwind CSS tokens) để Phase 2–4 code bám sát 100%.

**Out of Scope:**
- Chưa viết code React/NestJS hay Dockerfile trong Phase 1.

## 2. Verification & Approval Gate
- Toàn bộ 10 màn hình + Design System được tạo thành công trên Stitch và chia sẻ danh sách để Long xem trực tiếp.
- Mọi chỉnh sửa thẩm mỹ/bố cục được cập nhật ngay trên Stitch bằng `edit_screens` cho đến khi Long gõ duyệt.
- Không lưu bất kỳ API key nào vào repo.
