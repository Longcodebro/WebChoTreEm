import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationBarProps {
  currentPage: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  itemLabel?: string;
  compact?: boolean;
}

/**
 * Thanh phân trang gọn gàng, tái sử dụng cho bảng Admin, danh sách trò chơi, câu hỏi và bảng xếp hạng.
 * Tự động ẩn khi dữ liệu chỉ gói gọn trong 1 trang để giao diện luôn thoáng.
 */
export function PaginationBar({
  currentPage,
  totalItems,
  pageSize,
  onPageChange,
  itemLabel = 'mục',
  compact = false,
}: PaginationBarProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalPages <= 1) return null;

  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIdx = (safePage - 1) * pageSize + 1;
  const endIdx = Math.min(totalItems, safePage * pageSize);

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 ${
        compact ? 'pt-2.5' : 'pt-4'
      } text-xs font-bold text-[var(--text-secondary)]`}
    >
      <span className="truncate">
        {compact
          ? `Trang ${safePage}/${totalPages} (${totalItems})`
          : `Hiển thị ${startIdx}–${endIdx} / ${totalItems} ${itemLabel}`}
      </span>

      <div className="inline-flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          aria-label="Trang trước"
          className="inline-flex h-9 min-w-9 items-center justify-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-white px-2.5 text-[var(--text-primary)] hover:border-[var(--primary)] disabled:opacity-40 disabled:pointer-events-none"
        >
          <ChevronLeft className="h-4 w-4" />
          {!compact && <span className="hidden sm:inline">Trước</span>}
        </button>

        <span className="inline-flex h-9 min-w-12 items-center justify-center rounded-xl bg-[var(--surface-subtle)] px-2.5 font-extrabold text-[var(--primary)]">
          {safePage} / {totalPages}
        </span>

        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
          aria-label="Trang sau"
          className="inline-flex h-9 min-w-9 items-center justify-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-white px-2.5 text-[var(--text-primary)] hover:border-[var(--primary)] disabled:opacity-40 disabled:pointer-events-none"
        >
          {!compact && <span className="hidden sm:inline">Sau</span>}
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
