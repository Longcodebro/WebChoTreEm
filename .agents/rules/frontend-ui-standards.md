---
trigger: always_on
---
# Frontend UI/UX Mandatory Standards — WebChoTreEm

Mọi AI làm việc trên giao diện (`Stitch`, `apps/web`, CSS/Tailwind, React components) **BẮT BUỘC** áp dụng bộ workspace skills trong `.agents/skills/` (`frontend-design`, `ui-ux-pro-max`, `design-system`, `ui-styling`, `react-best-practices`, `web-design-guidelines`, `composition-patterns`) kèm các quy chuẩn sau:

1. **Thiết kế trước khi code (Design-First Proposal):**
   - Trước khi viết code UI mới, trình bày ngắn gọn cho Long duyệt: phong cách thiết kế, bảng màu (semantic tokens), cặp font chữ, và cấu trúc layout.
   - Chốt thiết kế sạch trên Stitch (`docs/design/DESIGN.md`) trước khi code.
2. **Thẩm mỹ sạch, có chủ đích & chống "mùi AI":**
   - Không dùng gradient tím/hồng mặc định; không lạm dụng shadow dày hay lồng card trong card vô tội vạ.
   - Không rải ALL-CAPS eyebrow thừa, không dùng emoji làm UI icon cho dashboard/navigation — dùng bộ icon SVG đồng nhất từ `lucide-react`.
   - Ưu tiên khoảng trắng (whitespace) rộng rãi, phân cấp thị giác rõ ràng, độ tương phản văn bản đạt chuẩn **WCAG AA (≥ 4.5:1)**, vùng chạm cho trẻ ≥ `48×48px`.
   - Tối giản mỗi màn hình 1 mục tiêu rõ ràng (không nhồi 3 cột chật chội hay mở sẵn drawer đè lên bảng dữ liệu).
3. **Component & Semantic Styling:**
   - Dùng CSS custom properties / Tailwind semantic tokens (`--bg-canvas`, `--surface-card`, `--primary`, `--text-primary`, `--border-subtle`...) — không hardcode mã hex rải rác trong component.
   - Tách component nhỏ, tái sử dụng được, tuân thủ `composition-patterns` và `react-best-practices`.
4. **Đầy đủ trạng thái UX:**
   - Mọi màn hình dữ liệu phải có đủ **Loading (Skeleton)**, **Empty state**, **Error state**, kèm micro-interaction mượt (`hover`, `active`, `focus-visible`, tôn trọng `prefers-reduced-motion`).
5. **Kiểm tra thực tế sau khi code (Mandatory Visual & Code QA):**
   - Bắt buộc pass `tsc --noEmit` và `eslint`.
   - Dùng **Browser sub-agent** mở `localhost` kiểm tra hiển thị thực tế ở cả **Desktop (`1440px`)** và **Mobile (`390px`)**, tự phát hiện và sửa ngay mọi lỗi tràn chữ, lệch layout, cuộn ngang hoặc tương phản kém trước khi báo xong.
