import type { RichTextSpan } from '@webchotreem/shared-types';
import { Fragment } from 'react';

interface RichTextViewProps {
  text: string;
  spans?: RichTextSpan[] | null;
  highlightRange?: { start: number; end: number } | null;
}

/**
 * Hiển thị văn bản thuần kèm các đoạn định dạng cỡ chữ / in đậm theo chỉ số ký tự.
 * Không dùng HTML thô nên an toàn tuyệt đối (chống XSS) và giữ nguyên text gốc cho TTS / Excel.
 */
export function RichTextView({ text, spans, highlightRange }: RichTextViewProps) {
  const hasHighlight = highlightRange && highlightRange.end > highlightRange.start;
  if ((!spans || spans.length === 0) && !hasHighlight) {
    return <>{text}</>;
  }
  if (!text) {
    return <>{text}</>;
  }

  const len = text.length;
  // Thu thập tất cả điểm cắt hợp lệ để gộp các span chồng lấp gọn gàng
  const points = new Set<number>([0, len]);
  const validSpans = (spans ?? [])
    .map((s) => ({
      start: Math.max(0, Math.min(len, Math.floor(s.start))),
      end: Math.max(0, Math.min(len, Math.floor(s.end))),
      fontSizePx: s.fontSizePx,
      bold: s.bold,
    }))
    .filter((s) => s.end > s.start && (s.fontSizePx || s.bold));

  const hlStart = hasHighlight ? Math.max(0, Math.min(len, highlightRange.start)) : -1;
  const hlEnd = hasHighlight ? Math.max(0, Math.min(len, highlightRange.end)) : -1;
  if (hasHighlight && hlEnd > hlStart) {
    points.add(hlStart);
    points.add(hlEnd);
  }

  if (validSpans.length === 0 && (!hasHighlight || hlEnd <= hlStart)) {
    return <>{text}</>;
  }

  for (const s of validSpans) {
    points.add(s.start);
    points.add(s.end);
  }
  const sortedPoints = Array.from(points).sort((a, b) => a - b);

  return (
    <>
      {sortedPoints.slice(0, -1).map((from, idx) => {
        const to = sortedPoints[idx + 1];
        const slice = text.slice(from, to);
        if (!slice) return null;

        let fontSizePx: number | undefined;
        let bold: boolean | undefined;
        for (const s of validSpans) {
          if (s.start <= from && s.end >= to) {
            if (s.fontSizePx) fontSizePx = s.fontSizePx;
            if (typeof s.bold === 'boolean') bold = s.bold;
          }
        }
        const isHighlighted = hasHighlight && from >= hlStart && to <= hlEnd;

        if (!fontSizePx && !bold && !isHighlighted) {
          return <Fragment key={idx}>{slice}</Fragment>;
        }

        return (
          <span
            key={idx}
            className={isHighlighted ? 'rounded bg-sky-100 px-0.5 text-sky-950' : undefined}
            style={{
              fontSize: fontSizePx ? `${fontSizePx}px` : undefined,
              fontWeight: bold ? 800 : undefined,
              lineHeight: fontSizePx ? 1.2 : undefined,
            }}
          >
            {slice}
          </span>
        );
      })}
    </>
  );
}

/**
 * Cập nhật/gộp một định dạng (fontSizePx hoặc bold) lên vùng chọn [start, end)
 * mà không làm mất định dạng ở các đoạn khác.
 */
export function applyRichTextSpan(
  prev: RichTextSpan[] | null | undefined,
  start: number,
  end: number,
  patch: { fontSizePx?: number; bold?: boolean },
  textLength: number,
): RichTextSpan[] {
  const safeStart = Math.max(0, Math.min(textLength, Math.floor(start)));
  const safeEnd = Math.max(0, Math.min(textLength, Math.floor(end)));
  if (safeEnd <= safeStart) return [...(prev ?? [])];

  const base = (prev ?? []).filter((s) => s.end > s.start);
  const next: RichTextSpan[] = [];

  for (const s of base) {
    // Phần nằm ngoài vùng chọn giữ nguyên
    if (s.end <= safeStart || s.start >= safeEnd) {
      next.push(s);
      continue;
    }
    if (s.start < safeStart) {
      next.push({ ...s, end: safeStart });
    }
    if (s.end > safeEnd) {
      next.push({ ...s, start: safeEnd });
    }
    // Phần giao nhau được ghi đè thuộc tính mới
    const overlapStart = Math.max(s.start, safeStart);
    const overlapEnd = Math.min(s.end, safeEnd);
    if (overlapEnd > overlapStart) {
      next.push({
        start: overlapStart,
        end: overlapEnd,
        fontSizePx: patch.fontSizePx !== undefined ? patch.fontSizePx : s.fontSizePx,
        bold: patch.bold !== undefined ? patch.bold : s.bold,
      });
    }
  }

  // Bảo đảm phủ kín cả phần chưa có span nào trước đó
  const points = new Set<number>([safeStart, safeEnd]);
  for (const s of next) {
    if (s.start > safeStart && s.start < safeEnd) points.add(s.start);
    if (s.end > safeStart && s.end < safeEnd) points.add(s.end);
  }
  const sorted = Array.from(points).sort((a, b) => a - b);
  for (let i = 0; i < sorted.length - 1; i += 1) {
    const a = sorted[i];
    const b = sorted[i + 1];
    const covered = next.some((s) => s.start <= a && s.end >= b);
    if (!covered) {
      next.push({ start: a, end: b, ...patch });
    }
  }

  return next
    .filter((s) => s.end > s.start && (s.fontSizePx || s.bold))
    .sort((a, b) => a.start - b.start);
}

/** Điều chỉnh chỉ số span đơn giản khi text đổi (giữ an toàn trong biên [0, length]) */
export function clampRichTextSpans(
  spans: RichTextSpan[] | null | undefined,
  textLength: number,
): RichTextSpan[] {
  if (!spans || spans.length === 0) return [];
  return spans
    .map((s) => ({
      ...s,
      start: Math.max(0, Math.min(textLength, s.start)),
      end: Math.max(0, Math.min(textLength, s.end)),
    }))
    .filter((s) => s.end > s.start && (s.fontSizePx || s.bold));
}
