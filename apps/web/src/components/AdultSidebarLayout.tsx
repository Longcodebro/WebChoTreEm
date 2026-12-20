import { LogOut, Sun } from 'lucide-react';
import type { ComponentType, ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../core/auth-context';

export interface SidebarNavItem {
  id: string;
  label: string;
  Icon: ComponentType<{ className?: string }>;
  active?: boolean;
  onClick: () => void;
}

interface AdultSidebarLayoutProps {
  portalLabel: string;
  navItems: SidebarNavItem[];
  /** Nút hành động nổi bật cố định ngay trong thanh bên trái (vd: Bật Góc của bé) */
  primaryAction?: {
    label: string;
    Icon: ComponentType<{ className?: string }>;
    onClick: () => void;
  };
  children: ReactNode;
}

/**
 * Khung bố cục thống nhất cho cả Admin, Giáo viên và Phụ huynh:
 * - Thanh bên trái cố định (sticky full-height trên Desktop, sticky compact bar trên Mobile) giúp cuộn trang không bị mất menu.
 * - Loại bỏ thanh nút chồng chéo ở đầu trang để vùng nội dung luôn gọn và thoáng.
 */
export function AdultSidebarLayout({
  portalLabel,
  navItems,
  primaryAction,
  children,
}: AdultSidebarLayoutProps) {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] flex flex-col lg:block">
      {/* Thanh bên trái cố định tuyệt đối trên Desktop (fixed) và ghim đỉnh (sticky) trên Mobile khi cuộn trang */}
      <aside className="sticky top-0 lg:fixed lg:inset-y-0 lg:left-0 z-30 w-full lg:w-64 lg:h-screen shrink-0 bg-white/95 backdrop-blur border-b-2 lg:border-b-0 lg:border-r-2 border-[var(--border-subtle)] px-4 py-3 lg:p-4 flex flex-col justify-between gap-3 lg:overflow-y-auto">
        <div className="space-y-3 lg:space-y-5">
          {/* Thương hiệu + nút đăng xuất nhanh trên Mobile */}
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]">
                <Sun className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-[var(--primary)] leading-tight truncate">
                  Vườn Quyền Của Bé
                </p>
                <p className="text-xs font-semibold text-[var(--text-secondary)] truncate">
                  {portalLabel}
                </p>
              </div>
            </div>

            <button
              type="button"
              aria-label="Đăng xuất"
              onClick={() => void handleLogout()}
              className="lg:hidden inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--status-danger)]"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>

          {/* Danh sách chức năng gọn trên thanh bên trái (tự xuống dòng trên Mobile, không tràn ngang) */}
          <nav
            aria-label="Chức năng quản lý"
            className="flex flex-wrap lg:flex-nowrap lg:flex-col gap-1.5"
          >
            {navItems.map(({ id, label, Icon, active, onClick }) => (
              <button
                key={id}
                type="button"
                onClick={onClick}
                className={`shrink-0 flex items-center gap-2 rounded-xl px-3 py-2 lg:px-3.5 lg:py-2.5 min-h-10 lg:min-h-11 text-xs sm:text-sm font-extrabold transition-colors text-left ${
                  active
                    ? 'bg-[var(--surface-subtle)] text-[var(--primary)] border border-[var(--primary)]/20'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="whitespace-nowrap">{label}</span>
              </button>
            ))}

            {primaryAction && (
              <button
                type="button"
                onClick={primaryAction.onClick}
                className="btn-tactile shrink-0 lg:mt-2 flex items-center justify-center lg:justify-start gap-2 rounded-xl bg-[var(--primary)] px-4 py-2.5 min-h-11 text-xs sm:text-sm font-extrabold text-white"
              >
                <primaryAction.Icon className="h-4 w-4 shrink-0" />
                <span className="whitespace-nowrap">{primaryAction.label}</span>
              </button>
            )}
          </nav>
        </div>

        {/* Thông tin người dùng & đăng xuất ghim đáy sidebar trên Desktop */}
        <div className="hidden lg:flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-4 mt-4">
          <div className="min-w-0 flex-1">
            <p
              title={user?.fullName ?? undefined}
              className="text-xs font-extrabold text-[var(--text-primary)] truncate"
            >
              {user?.fullName}
            </p>
            <p
              title={user?.email ?? undefined}
              className="text-[11px] text-[var(--text-secondary)] truncate"
            >
              {user?.email}
            </p>
          </div>
          <button
            type="button"
            aria-label="Đăng xuất"
            title="Đăng xuất"
            onClick={() => void handleLogout()}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--status-danger)] hover:text-[var(--status-danger)]"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </aside>

      {/* Vùng nội dung chính rộng rãi, bật @container để bảng/lưới co giãn theo bề rộng thực tế của vùng nội dung */}
      <main className="flex-1 min-w-0 lg:pl-64 @container">
        <div className="p-4 sm:p-8 space-y-6">{children}</div>
      </main>
    </div>
  );
}
