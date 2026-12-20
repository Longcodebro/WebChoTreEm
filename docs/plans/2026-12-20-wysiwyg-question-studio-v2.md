# Plan v2: Studio Soạn Câu Hỏi Trực Quan 1:1 & Đồng Bộ (WYSIWYG Question Studio)

- **Ngày lập:** 2026-12-20
- **Trạng thái:** Chờ Long duyệt thiết kế trên Stitch & kế hoạch trước khi hoàn thiện code
- **Mục tiêu:** Giải quyết dứt điểm cảm giác "khó căn chỉnh, chưa đồng bộ" ở bản v1, giúp giáo viên sửa câu hỏi trực quan **1:1 giống hệt màn hình bé chơi** và đảm bảo **toàn bộ khung soạn + chơi thử + thông báo vừa khít 1 màn hình (`1280×720`, `1440×900`, `390×844`) — không cần kéo cuộn và ẩn hoàn toàn thanh trượt thừa**.

---

## 1. Vấn đề của bản v1 & Cách giải quyết ở bản v2

| Vấn đề ở bản v1 | Giải pháp nâng cấp trong bản v2 |
| :--- | :--- |
| Các nút `+ Ảnh`, `Cỡ ảnh`, `+ Âm thanh` nhồi bên trong từng thẻ A/B/C làm thẻ soạn thảo **cao và lệch tỷ lệ** so với lúc bé chơi thật (`QuizModal`). | **Tách sạch 2 lớp:** Phần **Sân khấu 1:1** phía trên giữ nguyên 100% bố cục, khoảng cách và tỷ lệ của `QuizModal` thật; toàn bộ nút ảnh/âm thanh/cỡ chữ được gom gọn vào **1 Thanh Tinh Chỉnh Theo Ngữ Cảnh (Contextual Inspector Dock)** ở ngay dưới. |
| Chỉ có 3 mức ảnh `Nhỏ / Vừa / Lớn` và chưa chỉnh được cỡ chữ câu hỏi/đáp án riêng cho từng câu. | **Tô đậm/bôi đen đoạn văn bản → kéo chỉnh cỡ chữ trực tiếp** (floating mini-toolbar ngay trên chữ đang bôi đen, thanh trượt `14px – 36px` + nút `B` đậm) **+** **Kéo ảnh tự do đến vị trí mong muốn** (drag & resize 4 góc ngay trên khung câu hỏi/thẻ đáp án, **chữ luôn nằm đè lên trên ảnh (`z-index` cao hơn ảnh)**) **+** slider `40px – 140px` & nút `Đồng bộ cỡ ảnh cả 3 đáp án`. |
| Giao diện còn nhiều dòng thông báo hướng dẫn dư thừa gây rối mắt. | **Tắt toàn bộ chữ hướng dẫn/mẹo thừa** (bỏ dải mẹo vàng trong `Chơi thử ngay`, bỏ dòng mô tả ở footer, bỏ badge trạng thái "Vừa khít 1 màn hình", bỏ dòng nhắc cuộn trong dropdown, bỏ dải thông báo mẫu ở `Soạn thảo`). |
| Chế độ `Chơi thử ngay` có thanh cuộn dọc, bấm chọn đáp án thì bị cắt nút hoặc che thông báo ở laptop `1280×720`. | Tối ưu chiều cao toàn modal `≤ 660px`, khóa `scrollbar-none`, thu gọn padding/header khi `embedded` để **Câu hỏi + 3 Đáp án + Thanh thông báo Đúng/Sai** luôn nằm trọn trong 1 khung nhìn. |
| Sửa xong 1 câu muốn sang câu tiếp theo phải đóng modal và bấm mở lại. | Thêm **Dropdown chọn câu hỏi** **`Câu 1 / 30 ▾`** ngay trên thanh tiêu đề Studio: nhấn hoặc rê chuột mở danh sách hiển thị **5 dòng đầu tiên**, cuộn xuống xem thêm các câu còn lại và **ẩn hoàn toàn thanh trượt**. |
| Nguy cơ mất nội dung đang soạn dở khi chuyển câu khác hoặc bấm đóng modal. | Tích hợp **Cảnh báo thay đổi chưa lưu (`isDirty` guard):** mỗi khi đang sửa dở (chữ, ảnh, âm thanh, cỡ chữ/ảnh, đáp án đúng, số câu) mà chọn câu khác ở dropdown, bấm `Đóng`/`X`, click ra ngoài hoặc thoát, hệ thống bật hộp cảnh báo **3 lựa chọn**: **`Lưu & tiếp tục`**, **`Bỏ thay đổi`**, **`Ở lại sửa tiếp`**. |

---

## 2. Cấu trúc giao diện thiết kế (đã cập nhật theo góp ý mới nhất của Long)

- **Stitch Screen — `Soạn thảo 1:1`:** `projects/6691488799680761374/screens/6dd4241d9f93451582da5cfdbe32934c`
- **Stitch Screen — `Chơi thử ngay`:** `projects/6691488799680761374/screens/ba0e9d39c70e4b5082d7de04c2a321fb`
- **Quy tắc chống lệch & rớt dòng bắt buộc:** Mọi pill/nút dùng `inline-flex items-center justify-center whitespace-nowrap shrink-0 text-center leading-none`, modal rộng `max-w-[1100px]`, ẩn hoàn toàn thanh trượt (`scrollbar-none`).

1. **Thanh tiêu đề Studio (1 hàng gọn ~48px, bỏ `#1`, bỏ tiêu đề `Soạn câu #1 · Vườn an toàn`, bỏ badge `• Chưa lưu`):**
   - **Bên trái:** **Dropdown `Câu 1 / 30 ▾`** (click hoặc rê chuột mở danh sách **5 dòng**, cuộn mượt và **ẩn thanh trượt**; không có dòng nhắc thừa ở đáy).
   - **Bên phải:** Chuyển chế độ **`Soạn thảo`** ⇄ **`Chơi thử ngay`**, khung xem thử **`Máy tính`** / **`390px`**, nút đóng **`X`**.
2. **Sân khấu Thẻ 1:1 (Bỏ hàng trên cùng gồm badge `Vườn an toàn`, thanh tiến độ và `Câu số: [1]`):**
   - **Khung câu hỏi xanh dịu (`#EEF7F2`):** Nút loa đọc câu hỏi, văn bản hỗ trợ **bôi đen để chỉnh cỡ chữ riêng bằng thanh nổi**, ảnh hỗ trợ **kéo thả tự do & kéo cạnh dọc/ngang/góc** (chữ luôn nằm lớp trên `z-index` cao hơn ảnh).
   - **Lưới 3 thẻ đáp án A / B / C:** 3 cột đều nhau, click vào ô nào thì **Hàng 1** của thanh tinh chỉnh bên dưới tự động chuyển theo ô đó.
3. **Thanh Tinh Chỉnh 2 Phần Rõ Rệt (Inspector Dock):**
   - **Phần 1 (Biến động theo ô đang nhấp — `Câu hỏi` / `Đáp án A` / `B` / `C`):**
     - Ảnh của ô đó: `+ Ảnh / Đổi ảnh`, `Bỏ ảnh`, **3 mức `Nhỏ | Chuẩn | To`** *(kéo dọc/ngang/góc trực tiếp trên ảnh khi cần kích thước riêng)*.
     - Chữ của ô đó: **3 mức `Nhỏ | Chuẩn | To`** *(bôi đen đoạn chữ khi cần cỡ chữ riêng)*.
     - Audio của ô đó: `+ Audio`, nút `Nghe`, `Xóa` (**rê chuột vô vùng chỉnh sửa này sẽ tự phát audio của ô đó nếu có**).
   - **Phần 2 (Cố định — KHÔNG đổi khi nhấn ô khác; CHỈ đồng bộ 3 ô đáp án A/B/C, KHÔNG ảnh hưởng ô Câu hỏi):**
     - **Chữ 3 đáp án:** `Nhỏ | Chuẩn | To`.
     - **Ảnh 3 đáp án:** `Nhỏ | Chuẩn | To`.
     - **Dropdown `Đồng bộ theo ▾`** (ẩn thanh trượt): chọn **Đáp án A / B / C** để sao chép đồng đều kích thước/kiểu chữ & ảnh sang các đáp án còn lại.
4. **Chân modal (~48px, để trống bên trái):**
   - Nút **`Đóng`** + nút **`Lưu câu hỏi`** (*có thay đổi → đậm xanh bấm được; không thay đổi → mờ & disabled*).
   - **Cảnh báo thay đổi chưa lưu (`isDirty` guard):** vẫn giữ nguyên khi chuyển câu ở dropdown hoặc đóng modal khi đang sửa dở.

---

## 3. Phạm vi kỹ thuật & File ảnh hưởng

- `packages/shared-types/src/index.ts`: Bổ sung `imageHeightPx` trên `QuestionOption`, và `promptImageHeightPx`, `promptTextScale`, `optionTextScale` trên `QuestionMetadata` (lưu trong `metadataJson` & `optionsJson`, **không cần migrate DB**).
- `apps/api/src/questions/dto/questions.dto.ts`: Cho phép `imageHeightPx` hợp lệ (`32–240px`) trong `QuestionOptionDto`.
- `apps/web/src/engine/QuizModal.tsx`: Áp dụng đúng `promptImageHeightPx`, `imageHeightPx`, `promptTextScale`, `optionTextScale` và tối ưu kích thước chế độ `embedded` để không có thanh cuộn và luôn thấy đủ thông báo.
- `apps/web/src/components/QuestionStudioModal.tsx` & `apps/web/src/pages/QuestionBankPage.tsx`: Nâng cấp Studio 1:1 + Inspector Dock + chuyển câu nhanh `< Trước / Sau >`.

---

## 4. Tiêu chí nghiệm thu (Acceptance Criteria)

- [ ] Thiết kế Stitch được Long duyệt trước khi hoàn thiện code.
- [ ] Giao diện `Soạn thảo` và `Chơi thử ngay` có tỷ lệ thẻ, cỡ ảnh (`px`) và cỡ chữ **đồng bộ 1:1** với màn hình bé chơi thật.
- [ ] Ở độ phân giải `1280×720` và `1440×900`, toàn bộ modal (từ header tới footer, gồm cả banner thông báo Đúng/Sai khi chơi thử) **nằm gọn trong 1 khung, không cần kéo cuộn, không lộ thanh trượt**.
- [ ] Lưu câu hỏi thành công vào API/PostgreSQL (không lỗi validation 400), mở lại vẫn giữ nguyên `imageHeightPx`, `promptImageHeightPx`, `promptTextScale`, `optionTextScale`.
- [ ] `npm run verify && npm run build` pass hoàn toàn, rebuild `vuonquyen-api` và QA lại trên Chrome ở Desktop & `390px`.
