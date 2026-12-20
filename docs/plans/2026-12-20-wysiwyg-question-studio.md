# Plan: Studio Soạn Câu Hỏi Trực Quan (WYSIWYG) & Chơi Thử Ngay

- **Date:** 2026-12-20
- **Approved By:** Long
- **Scope:** Teacher Portal (`QuestionBankPage`, new `QuestionStudioModal`), `QuizModal`, `shared-types`, `questions.dto.ts`.

## Goals
1. Cho phép giáo viên soạn câu hỏi trực tiếp ngay trên khung thẻ thật của trò chơi (`QuizModal` layout): điền nội dung câu hỏi, 3 đáp án A/B/C, ảnh minh họa và âm thanh (cho câu hỏi và từng đáp án) tại chỗ.
2. Hỗ trợ chỉnh kích thước ảnh (`sm` Nhỏ / `md` Vừa / `lg` Lớn) riêng cho **ảnh câu hỏi** (`metadata.promptImageSize`) và **từng đáp án** (`option.imageSize`), hiển thị đồng nhất khi bé chơi thật.
3. Có nút chuyển **`Soạn thảo` ⇄ `Chơi thử ngay`** ngay trong modal (kèm khung xem **Máy tính** / **Điện thoại 390px**) sử dụng chính `QuizModal` thật để kiểm tra đọc âm thanh, hover đáp án, thông báo đúng/sai và kiểm tra tràn chữ/ảnh trước khi lưu.

## Acceptance Criteria
- [ ] `ImageSizeScale` (`'sm' | 'md' | 'lg'`) được lưu trong `QuestionOption.imageSize` và `QuestionMetadata.promptImageSize` (không cần migrate schema DB).
- [ ] `QuizModal` scale ảnh câu hỏi và ảnh từng đáp án đúng theo `sm / md / lg`.
- [ ] `QuestionStudioModal` cho phép soạn trực quan trên thẻ, chỉnh size ảnh live, và chuyển sang `Chơi thử ngay` (Desktop & Mobile `390px`) ngay trước khi bấm Lưu.
- [ ] `npm run verify && npm run build` pass và `vuonquyen-api` được rebuild.
