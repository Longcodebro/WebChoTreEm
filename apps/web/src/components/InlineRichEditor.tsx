import type { RichTextSpan } from '@webchotreem/shared-types';
import { Bold } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';

interface InlineRichEditorProps {
  /** Khóa đổi câu hỏi để nạp lại DOM an toàn khi chuyển câu từ dropdown */
  resetKey: string;
  value: string;
  spans: RichTextSpan[];
  placeholder: string;
  defaultFontSizePx: number;
  className?: string;
  onActivate?: () => void;
  onChange: (nextText: string, nextSpans: RichTextSpan[]) => void;
}

interface FloatingBarState {
  top: number;
  left: number;
  fontSizePx: number;
  bold: boolean;
}

/**
 * Dựng cây DOM an toàn (chỉ dùng createTextNode / span) từ text thuần + mảng RichTextSpan.
 * Không dùng HTML thô nên an toàn tuyệt đối với dữ liệu tiếng Việt và chống XSS.
 */
function populateEditorDom(root: HTMLElement, text: string, spans: RichTextSpan[]) {
  root.replaceChildren();
  if (!text) return;

  const len = text.length;
  const points = new Set<number>([0, len]);
  const valid = spans
    .map((s) => ({
      start: Math.max(0, Math.min(len, Math.floor(s.start))),
      end: Math.max(0, Math.min(len, Math.floor(s.end))),
      fontSizePx: s.fontSizePx,
      bold: s.bold,
    }))
    .filter((s) => s.end > s.start && (s.fontSizePx || s.bold));

  for (const s of valid) {
    points.add(s.start);
    points.add(s.end);
  }
  const sorted = Array.from(points).sort((a, b) => a - b);

  for (let i = 0; i < sorted.length - 1; i += 1) {
    const from = sorted[i];
    const to = sorted[i + 1];
    const slice = text.slice(from, to);
    if (!slice) continue;

    let fontSizePx: number | undefined;
    let bold: boolean | undefined;
    for (const s of valid) {
      if (s.start <= from && s.end >= to) {
        if (s.fontSizePx) fontSizePx = s.fontSizePx;
        if (typeof s.bold === 'boolean') bold = s.bold;
      }
    }

    if (!fontSizePx && !bold) {
      root.appendChild(document.createTextNode(slice));
    } else {
      const span = document.createElement('span');
      if (fontSizePx) {
        span.style.fontSize = `${fontSizePx}px`;
        span.style.lineHeight = '1.2';
      }
      if (bold) {
        span.style.fontWeight = '800';
      }
      span.appendChild(document.createTextNode(slice));
      root.appendChild(span);
    }
  }
}

/**
 * Đọc lại văn bản thuần & mảng RichTextSpan từ DOM contentEditable hiện tại.
 * Gộp các span liền kề có cùng định dạng để JSON gọn nhẹ.
 */
function extractTextAndSpans(root: HTMLElement): { text: string; spans: RichTextSpan[] } {
  let text = '';
  const rawSpans: RichTextSpan[] = [];

  const walk = (node: Node, curFs?: number, curBold?: boolean) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const chunk = node.textContent ?? '';
      if (!chunk) return;
      const start = text.length;
      text += chunk;
      const end = text.length;
      if (curFs || curBold) {
        rawSpans.push({
          start,
          end,
          ...(curFs ? { fontSizePx: curFs } : {}),
          ...(curBold ? { bold: true } : {}),
        });
      }
      return;
    }

    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as HTMLElement;

    if (el.tagName === 'BR') {
      text += '\n';
      return;
    }

    let nextFs = curFs;
    let nextBold = curBold;

    if (el.style?.fontSize) {
      const parsed = parseInt(el.style.fontSize, 10);
      if (!Number.isNaN(parsed) && parsed >= 10 && parsed <= 64) {
        nextFs = parsed;
      }
    }
    const fw = el.style?.fontWeight;
    if (
      fw === '800' ||
      fw === '700' ||
      fw === 'bold' ||
      el.tagName === 'B' ||
      el.tagName === 'STRONG'
    ) {
      nextBold = true;
    } else if (fw === '400' || fw === 'normal') {
      nextBold = false;
    }

    const isBlock = el !== root && (el.tagName === 'DIV' || el.tagName === 'P');
    if (isBlock && text.length > 0 && !text.endsWith('\n')) {
      text += '\n';
    }

    el.childNodes.forEach((child) => walk(child, nextFs, nextBold));
  };

  walk(root);

  // Gộp các đoạn liền kề giống hệt định dạng
  const merged: RichTextSpan[] = [];
  for (const s of rawSpans) {
    const prev = merged[merged.length - 1];
    if (
      prev &&
      prev.end === s.start &&
      prev.fontSizePx === s.fontSizePx &&
      Boolean(prev.bold) === Boolean(s.bold)
    ) {
      prev.end = s.end;
    } else {
      merged.push(s);
    }
  }

  return { text, spans: merged };
}

function getComputedFormatting(node: Node | null, root: HTMLElement, defaultFontSizePx: number) {
  let fontSizePx = defaultFontSizePx;
  let bold = false;
  let cur: Node | null = node;
  while (cur && cur !== root) {
    if (cur.nodeType === Node.ELEMENT_NODE) {
      const el = cur as HTMLElement;
      if (el.style?.fontSize) {
        const parsed = parseInt(el.style.fontSize, 10);
        if (!Number.isNaN(parsed)) fontSizePx = parsed;
      }
      const fw = el.style?.fontWeight;
      if (
        fw === '800' ||
        fw === '700' ||
        fw === 'bold' ||
        el.tagName === 'B' ||
        el.tagName === 'STRONG'
      ) {
        bold = true;
      }
    }
    cur = cur.parentNode;
  }
  return { fontSizePx, bold };
}

/** Xóa fontSize / fontWeight lồng bên trong đoạn vừa tách để kéo nhỏ lại từ 36px → 14px luôn ăn ngay */
function stripInlineFormatting(node: Node, clearFontSize: boolean, clearBold: boolean) {
  if (node.nodeType !== Node.ELEMENT_NODE) return;
  const el = node as HTMLElement;
  if (clearFontSize && el.style?.fontSize) {
    el.style.fontSize = '';
    el.style.lineHeight = '';
  }
  if (clearBold && el.style?.fontWeight) {
    el.style.fontWeight = '';
  }
  el.childNodes.forEach((child) => stripInlineFormatting(child, clearFontSize, clearBold));
}

/**
 * Trình soạn thảo chữ trực quan 100% thời gian thực (kiểu Canva):
 * - Gõ trực tiếp ngay trên thẻ thật, không bị nhảy/đổi chiều cao khi bấm thanh công cụ bên dưới.
 * - Bôi đen 1 đoạn chữ → thanh nổi [slider 12–36px] [B] hiện ngay phía trên cụm chữ đó.
 * - Kéo thanh trượt hoặc bấm B thấy chữ to/nhỏ/đậm NGAY LẬP TỨC, không cần bấm ra ngoài.
 */
export function InlineRichEditor({
  resetKey,
  value,
  spans,
  placeholder,
  defaultFontSizePx,
  className = '',
  onActivate,
  onChange,
}: InlineRichEditorProps) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const activeSpanRef = useRef<HTMLSpanElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const [floatingBar, setFloatingBar] = useState<FloatingBarState | null>(null);

  // Chỉ dựng lại DOM khi chuyển sang câu hỏi khác (resetKey đổi) để không làm nhảy con trỏ khi đang gõ
  useEffect(() => {
    const root = editorRef.current;
    if (!root) return;
    populateEditorDom(root, value, spans);
    savedRangeRef.current = null;
    activeSpanRef.current = null;
    setFloatingBar(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey]);

  const emitFromDom = useCallback(() => {
    const root = editorRef.current;
    if (!root) return;
    const { text, spans: nextSpans } = extractTextAndSpans(root);
    onChange(text, nextSpans);
  }, [onChange]);

  const readSelectionBar = useCallback(() => {
    const root = editorRef.current;
    const sel = window.getSelection();
    if (!root || !sel || sel.rangeCount === 0) return;

    const range = sel.getRangeAt(0);
    if (range.collapsed || !root.contains(range.commonAncestorContainer)) {
      return;
    }

    const rect = range.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return;

    savedRangeRef.current = range.cloneRange();
    activeSpanRef.current = null;

    const fmt = getComputedFormatting(range.startContainer, root, defaultFontSizePx);
    const barWidth = 224;
    const top = Math.max(10, rect.top - 48);
    const left = Math.min(
      Math.max(10, rect.left + rect.width / 2 - barWidth / 2),
      window.innerWidth - barWidth - 10,
    );

    setFloatingBar({
      top,
      left,
      fontSizePx: fmt.fontSizePx,
      bold: fmt.bold,
    });
  }, [defaultFontSizePx]);

  // Ẩn thanh nổi khi bấm ra ngoài cả vùng soạn chữ lẫn thanh nổi
  useEffect(() => {
    if (!floatingBar) return;
    const onPointerDownOutside = (e: PointerEvent) => {
      const target = e.target as Node;
      if (popoverRef.current?.contains(target)) return;
      if (editorRef.current?.contains(target)) return;
      activeSpanRef.current = null;
      savedRangeRef.current = null;
      setFloatingBar(null);
    };
    window.addEventListener('pointerdown', onPointerDownOutside);
    return () => window.removeEventListener('pointerdown', onPointerDownOutside);
  }, [floatingBar]);

  const applyFormatLive = (patch: { fontSizePx?: number; bold?: boolean }) => {
    const root = editorRef.current;
    if (!root || !floatingBar) return;

    const nextFs = patch.fontSizePx ?? floatingBar.fontSizePx;
    const nextBold = patch.bold ?? floatingBar.bold;

    let targetSpan = activeSpanRef.current;
    if (!targetSpan || !root.contains(targetSpan)) {
      const range = savedRangeRef.current;
      if (!range || range.collapsed) return;

      const fragment = range.extractContents();
      stripInlineFormatting(fragment, patch.fontSizePx !== undefined, patch.bold !== undefined);

      const wrapper = document.createElement('span');
      wrapper.style.fontSize = `${nextFs}px`;
      wrapper.style.lineHeight = '1.2';
      wrapper.style.fontWeight = nextBold ? '800' : '400';
      wrapper.appendChild(fragment);

      range.insertNode(wrapper);
      activeSpanRef.current = wrapper;
      targetSpan = wrapper;

      // Giữ vùng chọn bao quanh span vừa định dạng để người dùng nhìn rõ đoạn đang chỉnh
      const sel = window.getSelection();
      if (sel) {
        const nextRange = document.createRange();
        nextRange.selectNodeContents(wrapper);
        sel.removeAllRanges();
        sel.addRange(nextRange);
        savedRangeRef.current = nextRange.cloneRange();
      }
    } else {
      if (patch.fontSizePx !== undefined) {
        targetSpan.style.fontSize = `${patch.fontSizePx}px`;
        targetSpan.style.lineHeight = '1.2';
        targetSpan.childNodes.forEach((child) => stripInlineFormatting(child, true, false));
      }
      if (patch.bold !== undefined) {
        targetSpan.style.fontWeight = patch.bold ? '800' : '400';
        targetSpan.childNodes.forEach((child) => stripInlineFormatting(child, false, true));
      }
    }

    setFloatingBar((prev) => (prev ? { ...prev, fontSizePx: nextFs, bold: nextBold } : null));
    emitFromDom();
  };

  return (
    <>
      <div className="relative w-full min-w-0">
        {!value && (
          <span
            aria-hidden="true"
            className={`pointer-events-none select-none text-[var(--text-muted)] ${className}`}
          >
            {placeholder}
          </span>
        )}
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          onClick={(e) => {
            e.stopPropagation();
            onActivate?.();
          }}
          onFocus={() => onActivate?.()}
          onInput={() => {
            activeSpanRef.current = null;
            emitFromDom();
          }}
          onMouseUp={readSelectionBar}
          onKeyUp={readSelectionBar}
          onPaste={(e) => {
            e.preventDefault();
            const plain = e.clipboardData.getData('text/plain');
            document.execCommand('insertText', false, plain);
          }}
          className={`w-full min-h-[1.4em] break-anywhere cursor-text rounded-lg outline-none focus:ring-2 focus:ring-[var(--primary)]/25 ${
            !value ? 'absolute inset-0' : ''
          } ${className}`}
        />
      </div>

      {floatingBar && (
        <div
          ref={popoverRef}
          data-text-popover="true"
          style={{ top: `${floatingBar.top}px`, left: `${floatingBar.left}px` }}
          className="fixed z-50 inline-flex items-center gap-2 rounded-full border-2 border-[var(--border-subtle)] bg-white px-3 py-1.5 shadow-xl"
        >
          <input
            type="range"
            min={12}
            max={40}
            value={floatingBar.fontSizePx}
            onChange={(e) => applyFormatLive({ fontSizePx: Number(e.target.value) })}
            className="h-1.5 w-24 accent-[var(--primary)] cursor-pointer"
          />
          <span className="w-9 text-center text-xs font-extrabold text-[var(--text-primary)] tabular-nums">
            {floatingBar.fontSizePx}px
          </span>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => applyFormatLive({ bold: !floatingBar.bold })}
            className={`inline-flex h-7 w-7 items-center justify-center rounded-full border text-xs font-extrabold ${
              floatingBar.bold
                ? 'border-[var(--primary)] bg-[var(--primary)] text-white'
                : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
            }`}
          >
            <Bold className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </>
  );
}
