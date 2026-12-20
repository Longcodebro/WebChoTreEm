import { ChevronDown } from 'lucide-react';
import {
  Children,
  Fragment,
  isValidElement,
  type ReactElement,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react';

function extractNodeText(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractNodeText).join('');
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return extractNodeText(node.props.children);
  }
  return '';
}

function collectOptionEntries(
  children: ReactNode,
  acc: Array<{ value: string; label: string }> = [],
): Array<{ value: string; label: string }> {
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;
    if (child.type === Fragment) {
      collectOptionEntries((child as ReactElement<{ children?: ReactNode }>).props.children, acc);
      return;
    }
    if (child.type === 'option') {
      const props = child.props as { value?: string | number; children?: ReactNode };
      const label = extractNodeText(props.children).trim();
      const val = props.value !== undefined ? String(props.value) : label;
      acc.push({ value: val, label });
    } else if (
      child.type === 'optgroup' &&
      (child as ReactElement<{ children?: ReactNode }>).props.children
    ) {
      collectOptionEntries((child as ReactElement<{ children?: ReactNode }>).props.children, acc);
    }
  });
  return acc;
}

/**
 * Thẻ chọn đồng nhất mọi trình duyệt:
 * - Giữ nguyên `<select>` gốc trong suốt phủ trọn vùng bấm (giữ nguyên menu hệ điều hành, bàn phím, a11y).
 * - Phần hiển thị dùng Flex + `min-w-0 truncate` + icon `<ChevronDown />` tách rời để chữ dài luôn căn giữa
 *   và cắt `...` gọn gàng trước mũi tên, không bao giờ đè lên mũi tên hay hiện 2 mũi tên.
 */
export function StyledSelect({
  className = '',
  children,
  value,
  defaultValue,
  disabled,
  title,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement>) {
  const options = collectOptionEntries(children);
  const currentVal =
    value !== undefined
      ? String(value)
      : defaultValue !== undefined
        ? String(defaultValue)
        : undefined;
  const matched =
    currentVal !== undefined ? options.find((o) => o.value === currentVal) : options[0];
  const displayLabel = matched?.label ?? options[0]?.label ?? '';

  return (
    <div
      title={title ?? (displayLabel || undefined)}
      className={`relative flex items-center justify-between gap-2 overflow-hidden focus-within:border-[var(--primary)] ${
        disabled ? 'opacity-60 cursor-not-allowed' : ''
      } ${className}`}
    >
      <span className="flex-1 min-w-0 truncate text-left">{displayLabel}</span>
      <ChevronDown
        className="h-4 w-4 shrink-0 text-[var(--text-secondary)] pointer-events-none"
        aria-hidden="true"
      />
      <select
        {...rest}
        value={value}
        defaultValue={defaultValue}
        disabled={disabled}
        className="absolute inset-0 h-full w-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
      >
        {children}
      </select>
    </div>
  );
}
